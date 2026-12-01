import os
import time
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BACKGROUND_STYLES = {
    "pure_white": {"label": "Pure White Studio", "top": (255, 255, 255), "bottom": (248, 248, 248), "accent": None},
    "premium_studio": {"label": "Premium Ivory Studio", "top": (248, 246, 241), "bottom": (237, 230, 220), "accent": "soft_shadow"},
    "natural_wood": {"label": "Natural Wood Surface", "top": (242, 234, 222), "bottom": (196, 164, 128), "accent": "wood_grain"},
    "minimal_aesthetic": {"label": "Minimal Sage & Stone", "top": (244, 243, 238), "bottom": (222, 226, 214), "accent": "stone_horizon"},
    "festival": {"label": "Festive Warm Gold", "top": (250, 241, 224), "bottom": (235, 206, 165), "accent": "festive_glow"},
    "handmade_craft": {"label": "Handmade Linen & Clay", "top": (246, 239, 231), "bottom": (226, 210, 196), "accent": "linen_weave"},
    "lifestyle": {"label": "Sunlit Lifestyle Table", "top": (249, 245, 238), "bottom": (231, 221, 207), "accent": "window_light"},
}


def _create_backdrop(size: int, style: str) -> Image.Image:
    cfg = BACKGROUND_STYLES.get(style, BACKGROUND_STYLES["premium_studio"])
    top = np.array(cfg["top"], dtype=np.float32)
    bot = np.array(cfg["bottom"], dtype=np.float32)

    y = np.linspace(0, 1, size, dtype=np.float32)[:, None, None]
    grad = (1.0 - y) * top + y * bot
    arr = np.broadcast_to(grad, (size, size, 3)).astype(np.uint8).copy()

    accent = cfg["accent"]
    if accent == "wood_grain":
        horizon = int(size * 0.62)
        for row in range(horizon, size):
            wave = int(6 * np.sin(row * 0.14))
            arr[row, :, :] = np.clip(arr[row, :, :].astype(np.int16) + wave, 0, 255).astype(np.uint8)
        arr[horizon - 2 : horizon, :, :] = np.clip(arr[horizon, :, :].astype(np.int16) - 18, 0, 255).astype(np.uint8)
    elif accent == "stone_horizon":
        horizon = int(size * 0.65)
        arr[horizon:, :] = np.clip(arr[horizon:, :].astype(np.int16) - 10, 0, 255).astype(np.uint8)
    elif accent == "linen_weave":
        noise = ((np.indices((size, size)).sum(axis=0) % 4) == 0).astype(np.int16) * 4
        arr = np.clip(arr.astype(np.int16) - noise[:, :, None], 0, 255).astype(np.uint8)
    elif accent == "window_light":
        x = np.linspace(0, 1, size, dtype=np.float32)[None, :, None]
        beam = np.clip(1.0 - np.abs(x - 0.35) * 2.2, 0, 1) * 14
        arr = np.clip(arr.astype(np.float32) + beam, 0, 255).astype(np.uint8)
    elif accent == "festive_glow":
        yy, xx = np.ogrid[:size, :size]
        dist = np.sqrt((xx - size * 0.5) ** 2 + (yy - size * 0.45) ** 2) / (size * 0.6)
        glow = np.clip(1.0 - dist, 0, 1)[:, :, None] * 18
        arr = np.clip(arr.astype(np.float32) + glow, 0, 255).astype(np.uint8)

    return Image.fromarray(arr, mode="RGB")


def _enhance_lighting_preserve_color(bgr: np.ndarray) -> np.ndarray:
    """Apply gentle luminance CLAHE + soft detail sharpening while preserving product hue."""
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(8, 8))
    l_enhanced = clahe.apply(l_ch)
    # Blend 55% original L + 45% CLAHE L to keep natural tone without harsh shifts
    l_blend = cv2.addWeighted(l_ch, 0.55, l_enhanced, 0.45, 0)
    merged = cv2.merge([l_blend, a_ch, b_ch])
    enhanced = cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)

    # Gentle unsharp mask for clarity
    blur = cv2.GaussianBlur(enhanced, (0, 0), 1.4)
    sharpened = cv2.addWeighted(enhanced, 1.18, blur, -0.18, 0)
    return sharpened


def _extract_foreground_mask(bgr: np.ndarray) -> np.ndarray:
    """Segment central product foreground using GrabCut with clean morphological refinement."""
    h, w = bgr.shape[:2]
    # Resize working copy for fast reliable GrabCut
    scale = min(1.0, 600.0 / max(h, w))
    sw, sh = max(64, int(w * scale)), max(64, int(h * scale))
    small = cv2.resize(bgr, (sw, sh), interpolation=cv2.INTER_AREA)

    mask = np.zeros((sh, sw), np.uint8)
    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)

    margin_x = max(8, int(sw * 0.08))
    margin_y = max(8, int(sh * 0.08))
    rect = (margin_x, margin_y, sw - 2 * margin_x, sh - 2 * margin_y)

    try:
        cv2.grabCut(small, mask, rect, bgd_model, fgd_model, 5, cv2.GC_INIT_WITH_RECT)
        fg = np.where((mask == 2) | (mask == 0), 0, 255).astype(np.uint8)
    except Exception:
        fg = np.full((sh, sw), 255, dtype=np.uint8)

    # Fallback if GrabCut removed almost everything (e.g. bright product on white background)
    fg_ratio = float(np.count_nonzero(fg)) / float(sh * sw)
    if fg_ratio < 0.08 or fg_ratio > 0.97:
        # Use central soft ellipse + edge-saliency fallback
        fg = np.zeros((sh, sw), np.uint8)
        cv2.ellipse(fg, (sw // 2, sh // 2), (int(sw * 0.42), int(sh * 0.42)), 0, 0, 360, 255, -1)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, kernel)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, kernel)

    full_mask = cv2.resize(fg, (w, h), interpolation=cv2.INTER_LINEAR)
    full_mask = cv2.GaussianBlur(full_mask, (11, 11), 3)
    return full_mask


def process_product_photo(
    input_path: str,
    output_dir: str,
    background_style: str = "premium_studio",
    enhance_lighting: bool = True,
    remove_bg: bool = True,
) -> dict:
    style = background_style if background_style in BACKGROUND_STYLES else "premium_studio"
    bgr = cv2.imread(input_path)
    if bgr is None:
        raise ValueError("Could not decode uploaded image.")

    # Preserve product color & clarity
    processed_bgr = _enhance_lighting_preserve_color(bgr) if enhance_lighting else bgr.copy()
    rgb = cv2.cvtColor(processed_bgr, cv2.COLOR_BGR2RGB)
    prod_img = Image.fromarray(rgb, mode="RGB")

    canvas_size = 900
    backdrop = _create_backdrop(canvas_size, style)

    if remove_bg:
        mask_arr = _extract_foreground_mask(bgr)
        mask_img = Image.fromarray(mask_arr, mode="L")
        # Fit product cleanly inside 82% of studio frame preserving aspect ratio
        max_dim = int(canvas_size * 0.80)
        prod_img.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        mask_img = mask_img.resize(prod_img.size, Image.Resampling.LANCZOS)

        px = (canvas_size - prod_img.width) // 2
        py = (canvas_size - prod_img.height) // 2

        # Soft natural contact shadow beneath product
        shadow = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(shadow)
        sx0 = px + int(prod_img.width * 0.14)
        sx1 = px + int(prod_img.width * 0.86)
        sy0 = py + prod_img.height - int(canvas_size * 0.04)
        sy1 = sy0 + int(canvas_size * 0.07)
        sdraw.ellipse((sx0, sy0, sx1, sy1), fill=(37, 36, 33, 38))
        shadow = shadow.filter(ImageFilter.GaussianBlur(14))

        comp = backdrop.convert("RGBA")
        comp = Image.alpha_composite(comp, shadow)
        prod_rgba = prod_img.convert("RGBA")
        prod_rgba.putalpha(mask_img)
        comp.paste(prod_rgba, (px, py), prod_rgba)
        final_img = comp.convert("RGB")
    else:
        # Center-crop/pad cleanly with lighting enhancement
        prod_img.thumbnail((canvas_size - 80, canvas_size - 80), Image.Resampling.LANCZOS)
        px = (canvas_size - prod_img.width) // 2
        py = (canvas_size - prod_img.height) // 2
        final_img = backdrop.copy()
        final_img.paste(prod_img, (px, py))

    os.makedirs(output_dir, exist_ok=True)
    filename = f"studio-{style}-{int(time.time() * 1000)}.jpg"
    out_path = os.path.join(output_dir, filename)
    final_img.save(out_path, "JPEG", quality=92, optimize=True)

    external_api_configured = bool(os.getenv("REMOVEBG_API_KEY", "").strip())
    return {
        "filename": filename,
        "output_path": out_path,
        "background_style": style,
        "background_label": BACKGROUND_STYLES[style]["label"],
        "engine_mode": "opencv_grabcut_studio",
        "external_ai_configured": external_api_configured,
    }

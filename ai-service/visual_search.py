import json
import os
from pathlib import Path
import cv2
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from db import get_connection, get_paths

MIN_SIMILARITY_PERCENT = float(os.getenv("VISUAL_MIN_SIMILARITY", "48.0"))

CATEGORY_TO_PRODUCT_TYPE = {
    "Homemade Chocolates": "Artisanal Chocolate / Confection",
    "Homemade Sweets": "Festive Indian Mithai / Sweet Box",
    "Pickles & Snacks": "Small-Batch Pickle / Roasted Snack",
    "Handmade Soaps": "Botanical Cold-Process Soap",
    "Skincare Products": "Ayurvedic Skincare / Hair Elixir",
    "Handmade Handbags": "Handwoven Tote / Crossbody Bag",
    "Traditional Bags": "Embroidered Potli / Silk Textile",
    "Jewellery": "Handcrafted Indian Jewellery",
    "Handmade Crafts": "Artisanal Pottery / Craft Decor",
    "Home Decor": "Handcrafted Brass / Candle Home Decor",
}


def _resolve_local_image_path(image_url: str) -> Path | None:
    if not image_url:
        return None
    paths = get_paths()
    clean = image_url.strip()
    if clean.startswith("/images/"):
        candidate = paths["public_images"] / clean.lstrip("/")
        return candidate if candidate.exists() else None
    if "/uploads/" in clean:
        fname = clean.split("/uploads/")[-1]
        candidate = paths["server_uploads"] / fname
        return candidate if candidate.exists() else None
    p = Path(clean)
    return p if p.exists() else None


def _describe_dominant_color(bgr_img: np.ndarray) -> str:
    h, w = bgr_img.shape[:2]
    crop = bgr_img[int(h * 0.2) : int(h * 0.8), int(w * 0.2) : int(w * 0.8)]
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    med_h, med_s, med_v = np.median(hsv.reshape(-1, 3), axis=0)

    if med_v < 55:
        return "Deep Cocoa / Charcoal"
    if med_s < 35:
        return "Warm Ivory / Pearl" if med_v > 180 else "Natural Stone Beige"
    if med_h < 12 or med_h >= 165:
        return "Muted Rose / Terracotta"
    if 12 <= med_h < 28:
        return "Antique Brass / Warm Gold"
    if 28 <= med_h < 80:
        return "Sage Green / Botanical"
    return "Artisan Indigo / Teal"


def extract_visual_embedding(image_path_or_bytes) -> tuple[np.ndarray, str, dict]:
    """Extract a 160-dim L2-normalized spatial HSV + Sobel orientation + texture embedding."""
    if isinstance(image_path_or_bytes, (bytes, bytearray)):
        arr = np.frombuffer(image_path_or_bytes, dtype=np.uint8)
        bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    else:
        bgr = cv2.imread(str(image_path_or_bytes))

    if bgr is None:
        raise ValueError("Unable to decode image for visual search.")

    resized = cv2.resize(bgr, (256, 256), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(resized, cv2.COLOR_BGR2HSV)

    feats = []
    # 1. Global HSV histogram (24 H + 16 S + 16 V = 56 dims)
    h_hist = cv2.calcHist([hsv], [0], None, [24], [0, 180]).flatten()
    s_hist = cv2.calcHist([hsv], [1], None, [16], [0, 256]).flatten()
    v_hist = cv2.calcHist([hsv], [2], None, [16], [0, 256]).flatten()
    for hist in (h_hist, s_hist, v_hist):
        feats.append(hist / (np.linalg.norm(hist) + 1e-6))

    # 2. 2x2 Spatial quadrant HSV histograms (4 * (12 H + 8 S) = 80 dims)
    for r0, r1 in ((0, 128), (128, 256)):
        for c0, c1 in ((0, 128), (128, 256)):
            quad = hsv[r0:r1, c0:c1]
            qh = cv2.calcHist([quad], [0], None, [12], [0, 180]).flatten()
            qs = cv2.calcHist([quad], [1], None, [8], [0, 256]).flatten()
            feats.append(qh / (np.linalg.norm(qh) + 1e-6))
            feats.append(qs / (np.linalg.norm(qs) + 1e-6))

    # 3. Sobel edge orientation histogram (16 dims) + texture density (8 dims)
    gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    mag, ang = cv2.cartToPolar(gx, gy, angleInDegrees=True)
    orient_hist, _ = np.histogram(ang % 180.0, bins=16, range=(0, 180), weights=mag)
    feats.append(orient_hist.astype(np.float32) / (np.linalg.norm(orient_hist) + 1e-6))

    center_mag = float(np.mean(mag[64:192, 64:192]))
    edge_density = float(np.mean(mag > 0.18))
    sat_mean = float(np.mean(hsv[:, :, 1])) / 255.0
    val_mean = float(np.mean(hsv[:, :, 2])) / 255.0
    extra = np.array(
        [
            center_mag,
            edge_density,
            sat_mean,
            val_mean,
            float(np.std(gray)),
            float(np.std(hsv[:, :, 0])) / 90.0,
            0.25,
            0.25,
        ],
        dtype=np.float32,
    )
    feats.append(extra / (np.linalg.norm(extra) + 1e-6))

    vec = np.concatenate(feats).astype(np.float32)
    vec = vec / (np.linalg.norm(vec) + 1e-6)

    dominant_color = _describe_dominant_color(resized)
    style_hint = "Intricate / Textured" if edge_density > 0.22 else "Minimal / Smooth"
    attributes = {
        "dominant_color": dominant_color,
        "style": style_hint,
        "edge_density": round(edge_density, 3),
    }
    return vec, dominant_color, attributes


def index_all_product_embeddings() -> dict:
    conn = get_connection()
    indexed = 0
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.id, p.category, p.image,
                       (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS primary_img
                FROM products p
                WHERE p.status = 'active'
                """
            )
            products = cur.fetchall()

            for p in products:
                raw_img = p.get("primary_img") or (str(p.get("image") or "").split("|")[0].strip())
                local_path = _resolve_local_image_path(raw_img)
                if not local_path:
                    continue
                try:
                    vec, dom_color, _ = extract_visual_embedding(local_path)
                    cur.execute(
                        """
                        INSERT INTO product_embeddings (product_id, image_path, embedding_json, dominant_color, category, model_name)
                        VALUES (%s, %s, %s, %s, %s, 'cv_color_hog_v1')
                        ON DUPLICATE KEY UPDATE
                          image_path = VALUES(image_path),
                          embedding_json = VALUES(embedding_json),
                          dominant_color = VALUES(dominant_color),
                          category = VALUES(category),
                          model_name = VALUES(model_name)
                        """,
                        (p["id"], raw_img, json.dumps(vec.tolist()), dom_color, p["category"]),
                    )
                    indexed += 1
                except Exception:
                    continue
    finally:
        conn.close()
    return {"indexed_products": indexed, "model_name": "cv_color_hog_v1"}


def search_similar_products(image_bytes: bytes, sort_by: str = "relevance", limit: int = 8) -> dict:
    q_vec, dom_color, attrs = extract_visual_embedding(image_bytes)

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS cnt FROM products WHERE status = 'active'")
            prod_cnt = int((cur.fetchone() or {}).get("cnt") or 0)
            cur.execute("SELECT COUNT(*) AS cnt FROM product_embeddings")
            emb_cnt = int((cur.fetchone() or {}).get("cnt") or 0)
            if emb_cnt == 0 or emb_cnt < prod_cnt:
                index_all_product_embeddings()

            cur.execute(
                """
                SELECT pe.product_id, pe.embedding_json, pe.dominant_color, pe.model_name,
                       p.product_name, p.description, p.price, p.stock, p.category, p.parent_category, p.image,
                       u.name AS seller_name, sp.brand_name
                FROM product_embeddings pe
                JOIN products p ON p.id = pe.product_id
                JOIN users u ON u.id = p.seller_id
                LEFT JOIN sellers s ON s.user_id = p.seller_id
                LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
                WHERE p.status = 'active' AND COALESCE(s.approval_status, 'approved') = 'approved'
                """
            )
            rows = cur.fetchall()
    finally:
        conn.close()

    if not rows:
        return {
            "analysis": {
                "product_type": "Unknown Handmade Piece",
                "predicted_category": "Handmade Crafts",
                "dominant_color": dom_color,
                "style": attrs["style"],
                "model_name": "cv_color_hog_v1",
                "openclip_configured": False,
                "low_confidence": True,
            },
            "matches": [],
        }

    matrix = np.array([json.loads(r["embedding_json"]) for r in rows], dtype=np.float32)
    sims = cosine_similarity(q_vec.reshape(1, -1), matrix)[0]

    candidates = []
    for row, sim in zip(rows, sims):
        score = round(float(sim) * 100, 1)
        imgs = [
            s.strip()
            for s in str(row.get("image") or "").split("|")
            if s.strip() and "unsplash.com" not in s
        ]
        candidates.append(
            {
                "id": row["product_id"],
                "product_name": row["product_name"],
                "description": row["description"],
                "price": float(row["price"]),
                "stock": int(row["stock"] or 0),
                "category": row["category"],
                "parent_category": row.get("parent_category") or row["category"],
                "image": imgs[0] if imgs else "/images/fallback-product.svg",
                "images": imgs or ["/images/fallback-product.svg"],
                "seller_name": row.get("brand_name") or row.get("seller_name") or "Artisan Studio",
                "dominant_color": row["dominant_color"],
                "similarity_score": score,
            }
        )

    candidates.sort(key=lambda x: -x["similarity_score"])
    best_candidate = candidates[0] if candidates else None
    filtered = [m for m in candidates if m["similarity_score"] >= MIN_SIMILARITY_PERCENT]
    low_confidence = len(filtered) == 0

    if sort_by == "price_asc":
        filtered.sort(key=lambda x: (x["price"], -x["similarity_score"]))
    elif sort_by == "price_desc":
        filtered.sort(key=lambda x: (-x["price"], -x["similarity_score"]))
    else:
        filtered.sort(key=lambda x: -x["similarity_score"])

    top_matches = filtered[:limit]
    predicted_category = (
        top_matches[0]["category"]
        if top_matches
        else (best_candidate["category"] if best_candidate else "Handmade Crafts")
    )
    product_type = CATEGORY_TO_PRODUCT_TYPE.get(
        predicted_category, f"Handmade {predicted_category}"
    )

    return {
        "analysis": {
            "product_type": product_type,
            "predicted_category": predicted_category,
            "dominant_color": dom_color,
            "style": attrs["style"],
            "model_name": "cv_color_hog_v1",
            "openclip_configured": False,
            "low_confidence": low_confidence,
            "min_similarity_threshold": MIN_SIMILARITY_PERCENT,
        },
        "matches": top_matches,
    }

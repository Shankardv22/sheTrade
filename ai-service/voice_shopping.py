import re
from db import get_connection
from mentor_engine import detect_language

CATEGORY_KEYWORDS = {
    "Homemade Chocolates": ["chocolate", "chocolates", "truffle", "truffles", "cocoa", "ಚಾಕೊಲೇಟ್", "चॉकलेट"],
    "Homemade Sweets": ["sweet", "sweets", "mithai", "laddoo", "kaju", "ಸಿಹಿ", "मिठाई", "लड्डू"],
    "Pickles & Snacks": ["pickle", "pickles", "snack", "snacks", "chakli", "achaar", "ಉಪ್ಪಿನಕಾಯಿ", "ತಿಂಡಿ", "अचार", "नाश्ता"],
    "Handmade Soaps": ["soap", "soaps", "bath", "ಸಾಬೂನು", "साबुन"],
    "Skincare Products": ["skin", "skincare", "oil", "serum", "mask", "face", "clay", "ಸ್ಕಿನ್", "स्किन", "तेल"],
    "Handmade Handbags": ["handbag", "handbags", "tote", "bag", "bags", "ಬ್ಯಾಗ್", "बैग", "हैंडबैग"],
    "Traditional Bags": ["potli", "traditional bag", "ethnic bag", "clutch", "ಪೋಟ್ಲಿ", "पोटली"],
    "Jewellery": ["jewel", "jewellery", "jewelry", "necklace", "choker", "earring", "jhumka", "ಆಭರಣ", "ज्वेलरी", "गहने"],
    "Handmade Crafts": ["craft", "crafts", "terracotta", "warli", "vase", "ಕಲೆ", "क्राफ्ट"],
    "Home Decor": ["decor", "brass", "urli", "tray", "home", "ಅಲಂಕಾರ", "सजावट"],
}

GIFT_KEYWORDS = ["gift", "gifts", "birthday", "mother", "mom", "diwali", "festive", "anniversary", "ಉಡುಗೊರೆ", "ತಾಯಿ", "तोहफा", "गिफ्ट", "माँ"]
CART_KEYWORDS = ["add to cart", "add this", "buy", "cart", "bag", "ಕಾರ್ಟ್", "ಸೇರಿಸಿ", "कार्ट", "जोड़ें", "खरीद"]
DETAIL_KEYWORDS = ["describe", "detail", "available", "stock", "tell me about", "ವಿವರ", "ಸ್ಟಾಕ್", "जानकारी", "उपलब्ध"]


def _format_product(row: dict) -> dict:
    imgs = [s.strip() for s in str(row.get("image") or "").split("|") if s.strip() and "unsplash.com" not in s]
    return {
        "id": row["id"],
        "product_name": row["product_name"],
        "description": row["description"],
        "price": float(row["price"]),
        "stock": int(row["stock"] or 0),
        "category": row["category"],
        "image": imgs[0] if imgs else "/images/fallback-product.svg",
        "images": imgs or ["/images/fallback-product.svg"],
        "seller_name": row.get("brand_name") or row.get("seller_name") or "Women Artisan Studio",
    }


def process_voice_shopping(query: str, selected_lang: str = "en", context_product_ids: list[int] | None = None) -> dict:
    lang = detect_language(query, selected_lang)
    lower = (query or "").lower()

    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT p.*, u.name AS seller_name, sp.brand_name
                FROM products p
                JOIN users u ON u.id = p.seller_id
                LEFT JOIN sellers s ON s.user_id = p.seller_id
                LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
                WHERE p.status = 'active' AND COALESCE(s.approval_status, 'approved') = 'approved'
                ORDER BY p.is_best_seller DESC, p.id DESC
                """
            )
            all_rows = cur.fetchall()
    finally:
        conn.close()

    all_products = [_format_product(r) for r in all_rows]

    # 1. Check for Add-to-Cart confirmation request (never adds silently without confirmation)
    if any(k in lower for k in CART_KEYWORDS):
        candidate = None
        best_hits = 0
        for p in all_products:
            words = [w for w in re.findall(r"[a-z0-9]+", p["product_name"].lower()) if len(w) > 3]
            hits = sum(1 for w in words if w in lower or (len(w) > 4 and w.rstrip("s") in lower))
            if hits > best_hits:
                best_hits = hits
                candidate = p
        if not candidate and context_product_ids:
            candidate = next((p for p in all_products if p["id"] == context_product_ids[0]), None)

        if candidate:
            if candidate["stock"] <= 0:
                msg = (
                    f"{candidate['product_name']} is currently out of stock."
                    if lang == "en"
                    else f"{candidate['product_name']} ಸದ್ಯ ಸ್ಟಾಕ್‌ನಲ್ಲಿ ಇಲ್ಲ."
                    if lang == "kn"
                    else f"{candidate['product_name']} अभी स्टॉक में उपलब्ध नहीं है।"
                )
                return {"action": "out_of_stock", "language": lang, "reply": msg, "products": [candidate], "pending_cart_product": None}

            msg = (
                f"I found {candidate['product_name']} for ₹{candidate['price']:.0f} ({candidate['stock']} in stock). Please confirm if I should add 1 to your shopping bag."
                if lang == "en"
                else f"{candidate['product_name']} ಬೆಲೆ ₹{candidate['price']:.0f} ({candidate['stock']} ಲಭ್ಯವಿದೆ). ಇದನ್ನು ನಿಮ್ಮ ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲು ದಯವಿಟ್ಟು ಖಚಿತಪಡಿಸಿ."
                if lang == "kn"
                else f"मुझे {candidate['product_name']} मिला है जिसकी कीमत ₹{candidate['price']:.0f} है ({candidate['stock']} उपलब्ध)। कृपया बताएं क्या मैं इसे आपके कार्ट में जोड़ दूँ?"
            )
            return {
                "action": "confirm_add_to_cart",
                "language": lang,
                "reply": msg,
                "products": [candidate],
                "pending_cart_product": candidate,
            }

    # 2. Extract budget
    budget_match = re.search(r"(?:under|below|within|less than|upto|up to|rs\.?|₹|ಒಳಗೆ|ಕೆಳಗೆ|के अंदर|से कम)\s*(\d+)", lower)
    if not budget_match:
        # Handle "500 rupees" or "500 के नीचे"
        budget_match = re.search(r"(\d+)\s*(?:rupees|rs|₹|ರೂಪಾಯಿ|रुपये)", lower)
    budget = float(budget_match.group(1)) if budget_match else None

    # 3. Match categories or gift intent
    matched_cats = []
    for cat, kws in CATEGORY_KEYWORDS.items():
        if any(kw in lower for kw in kws):
            matched_cats.append(cat)

    is_gift = any(k in lower for k in GIFT_KEYWORDS)
    if not matched_cats and is_gift:
        matched_cats = ["Homemade Chocolates", "Homemade Sweets", "Jewellery", "Traditional Bags", "Home Decor", "Skincare Products"]

    results = [p for p in all_products if p["stock"] > 0]
    if matched_cats:
        results = [p for p in results if p["category"] in matched_cats]
    else:
        # Text token matching against product name/description
        tokens = [t for t in re.findall(r"[a-z0-9]+", lower) if len(t) > 3 and t not in {"show", "find", "under", "rupees", "want", "please", "with", "that", "this"}]
        if tokens:
            token_hits = [
                p for p in results
                if any(t in p["product_name"].lower() or t in p["description"].lower() or t in p["category"].lower() for t in tokens)
            ]
            if token_hits:
                results = token_hits

    if budget is not None:
        results = [p for p in results if p["price"] <= budget]

    picked = results[:6]

    # 4. Product detail / availability inquiry
    if any(k in lower for k in DETAIL_KEYWORDS) and picked:
        first = picked[0]
        msg = (
            f"{first['product_name']} by {first['seller_name']} costs ₹{first['price']:.0f} and has {first['stock']} units available. {first['description']}"
            if lang == "en"
            else f"{first['product_name']} ಬೆಲೆ ₹{first['price']:.0f} ಮತ್ತು {first['stock']} ಲಭ್ಯವಿದೆ. {first['description']}"
            if lang == "kn"
            else f"{first['product_name']} की कीमत ₹{first['price']:.0f} है और {first['stock']} पीस उपलब्ध हैं। {first['description']}"
        )
        return {"action": "product_info", "language": lang, "reply": msg, "products": picked, "pending_cart_product": None}

    if picked:
        summary_names = ", ".join(f"{p['product_name']} (₹{p['price']:.0f})" for p in picked[:3])
        if lang == "kn":
            reply = f"ನಿಮ್ಮ ಹುಡುಕಾಟಕ್ಕೆ ಹೊಂದುವ {len(picked)} ಉತ್ಪನ್ನಗಳು ಸಿಕ್ಕಿವೆ: {summary_names}. ಹೆಚ್ಚಿನ ವಿವರಗಳಿಗೆ ಅಥವಾ ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲು ಆಯ್ಕೆಮಾಡಿ."
        elif lang == "hi":
            reply = f"आपकी पसंद के {len(picked)} उत्पाद मिले हैं: {summary_names}। अधिक जानकारी या कार्ट में जोड़ने के लिए किसी भी उत्पाद को चुनें।"
        else:
            budget_note = f" under ₹{int(budget)}" if budget else ""
            reply = f"I found {len(picked)} handcrafted match(es){budget_note} in SheTrade: {summary_names}."
    else:
        if lang == "kn":
            reply = "ಕ್ಷಮಿಸಿ, ಆ ಹುಡುಕಾಟಕ್ಕೆ ತಕ್ಕ ವಸ್ತುಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೊಂದು ವರ್ಗ ಅಥವಾ ಬಜೆಟ್ ಪ್ರಯತ್ನಿಸಿ."
        elif lang == "hi":
            reply = "माफ कीजिए, इस बजट या श्रेणी में कोई उत्पाद नहीं मिला। कृपया दूसरा बजट या श्रेणी आज़माएं।"
        else:
            reply = "I could not find an in-stock match for that request. Try a different category or budget (for example, soaps start at ₹150 and chocolates at ₹250)."

    return {
        "action": "search_results",
        "language": lang,
        "reply": reply,
        "products": picked,
        "pending_cart_product": None,
    }

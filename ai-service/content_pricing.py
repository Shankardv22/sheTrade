import os
import re
import httpx
from db import get_connection


async def generate_product_listing(
    product_name: str,
    category: str,
    materials: str = "",
    colour: str = "",
    features: str = "",
):
    clean_name = product_name.strip() or "Artisanal Handmade Creation"
    clean_cat = category.strip() or "Handmade Crafts"
    mat_list = [m.strip() for m in re.split(r"[,;]+", materials) if m.strip()]
    feat_list = [f.strip() for f in re.split(r"[,;\n]+", features) if f.strip()]

    title = f"{clean_name}"
    if colour.strip() and colour.strip().lower() not in clean_name.lower():
        title = f"{colour.strip().title()} {clean_name}"

    mat_phrase = ", ".join(mat_list) if mat_list else "carefully sourced natural ingredients and artisan materials"
    colour_phrase = f" finished in {colour.strip()}" if colour.strip() else ""

    description = (
        f"Thoughtfully handcrafted in small batches under our {clean_cat} collection, {clean_name} is made with {mat_phrase}{colour_phrase}. "
        f"Designed for everyday enjoyment and mindful gifting, every piece reflects authentic home-studio care with honest quality and attention to detail."
    )

    key_features = feat_list[:5] if feat_list else [
        f"Crafted in small batches in the {clean_cat} tradition",
        f"Made using {mat_phrase}",
        "Prepared by an independent woman-led studio on SheTrade",
        "Carefully packed for safe pan-India delivery",
    ]

    raw_keywords = [
        clean_name.lower(),
        clean_cat.lower(),
        "handmade in india",
        "women entrepreneur gift",
        *[m.lower() for m in mat_list[:4]],
    ]
    if colour.strip():
        raw_keywords.append(colour.strip().lower())
    keywords = list(dict.fromkeys([k for k in raw_keywords if k]))

    caption = (
        f"Fresh from our studio: {title}. Handcrafted with {mat_phrase}—made in small batches for your home or next thoughtful gift. "
        f"Available now on SheTrade. #SheTrade #HandmadeInIndia #{re.sub(r'[^a-zA-Z0-9]', '', clean_cat)}"
    )

    engine_mode = "rule_based_content_generator"
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    if openai_key:
        try:
            prompt = (
                f"Generate a concise ecommerce listing in JSON with keys title, description, key_features (array of 4), keywords (array of 6), marketing_caption "
                f"for an Indian handmade product: name={clean_name}, category={clean_cat}, materials={materials}, colour={colour}, features={features}."
            )
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {openai_key}"},
                    json={
                        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                        "response_format": {"type": "json_object"},
                        "messages": [{"role": "user", "content": prompt}],
                    },
                )
                if r.status_code == 200:
                    import json
                    parsed = json.loads(r.json()["choices"][0]["message"]["content"])
                    return {
                        "title": parsed.get("title", title),
                        "description": parsed.get("description", description),
                        "key_features": parsed.get("key_features", key_features),
                        "keywords": parsed.get("keywords", keywords),
                        "marketing_caption": parsed.get("marketing_caption", caption),
                        "engine_mode": "openai_llm",
                        "external_ai_configured": True,
                    }
        except Exception:
            pass

    return {
        "title": title,
        "description": description,
        "key_features": key_features,
        "keywords": keywords,
        "marketing_caption": caption,
        "engine_mode": engine_mode,
        "external_ai_configured": bool(openai_key),
    }


def calculate_smart_price(
    category: str,
    material_cost: float,
    packaging_cost: float,
    labour_cost: float,
    other_expenses: float,
    desired_margin_pct: float,
):
    total_cost = max(0.0, float(material_cost) + float(packaging_cost) + float(labour_cost) + float(other_expenses))
    margin_pct = min(80.0, max(5.0, float(desired_margin_pct)))

    # Selling price = total_cost / (1 - margin) rounded nicely to nearest ₹5
    raw_price = total_cost / (1.0 - margin_pct / 100.0) if total_cost > 0 else 250.0
    suggested_price = round(raw_price / 5.0) * 5.0
    expected_profit = round(suggested_price - total_cost, 2)
    actual_margin_pct = round((expected_profit / suggested_price) * 100.0, 1) if suggested_price > 0 else 0.0

    # Real MySQL market comparison
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT price FROM products WHERE category = %s AND status = 'active'",
                (category,),
            )
            cat_rows = cur.fetchall()
            if not cat_rows:
                cur.execute("SELECT price FROM products WHERE status = 'active'")
                cat_rows = cur.fetchall()

            cur.execute(
                """
                SELECT COALESCE(SUM(oi.quantity), 0) AS units, COALESCE(AVG(oi.price), 0) AS avg_sold_price
                FROM order_items oi
                JOIN products p ON p.id = oi.product_id
                WHERE p.category = %s
                """,
                (category,),
            )
            sales_row = cur.fetchone()
    finally:
        conn.close()

    prices = sorted([float(r["price"]) for r in cat_rows if float(r["price"]) > 0])
    market_min = prices[0] if prices else 150.0
    market_max = prices[-1] if prices else 800.0
    market_avg = round(sum(prices) / len(prices), 2) if prices else 420.0

    if suggested_price < market_min * 0.85:
        positioning = "Below Category Range"
        advice = (
            f"Your cost-based price (₹{suggested_price:.0f}) is below most {category} listings on SheTrade (₹{market_min:.0f}–₹{market_max:.0f}). "
            "Check that you included enough value for your labour and packaging."
        )
    elif suggested_price > market_max * 1.2:
        positioning = "Premium Tier"
        advice = (
            f"Your cost-based price (₹{suggested_price:.0f}) is above the current {category} average (₹{market_avg:.0f}). "
            "Highlight gift packaging, bespoke craft, or bulk weight clearly so buyers understand the value."
        )
    else:
        positioning = "Competitive Market Fit"
        advice = (
            f"₹{suggested_price:.0f} fits well within SheTrade's {category} range (₹{market_min:.0f}–₹{market_max:.0f}, average ₹{market_avg:.0f})."
        )

    return {
        "total_cost": round(total_cost, 2),
        "suggested_selling_price": round(suggested_price, 2),
        "expected_profit": expected_profit,
        "profit_margin_pct": actual_margin_pct,
        "positioning": positioning,
        "advice": advice,
        "disclaimer": "Pricing calculations are planning estimates only and do not guarantee sales volume or profit.",
        "market_benchmark": {
            "category": category,
            "listing_count": len(prices),
            "min_price": market_min,
            "max_price": market_max,
            "avg_price": market_avg,
            "category_units_sold": int(sales_row["units"] or 0) if sales_row else 0,
        },
    }

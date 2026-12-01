import json
import pandas as pd
from db import get_connection


def analyze_seller_growth(seller_id: int):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id, product_name, description, price, stock, category, image, status FROM products WHERE seller_id = %s ORDER BY id DESC",
                (seller_id,),
            )
            products = cur.fetchall()

            cur.execute(
                """
                SELECT oi.order_id, oi.product_id, oi.quantity, oi.price,
                       o.status AS order_status, o.city, o.created_at
                FROM order_items oi
                JOIN orders o ON o.id = oi.order_id
                JOIN products p ON p.id = oi.product_id
                WHERE COALESCE(oi.seller_id, p.seller_id) = %s
                  AND o.status != 'Cancelled'
                """,
                (seller_id,),
            )
            order_items = cur.fetchall()

            cur.execute(
                """
                SELECT be.product_id, be.event_type, COUNT(*) AS cnt
                FROM browsing_events be
                JOIN products p ON p.id = be.product_id
                WHERE p.seller_id = %s
                GROUP BY be.product_id, be.event_type
                """,
                (seller_id,),
            )
            demand_rows = cur.fetchall()

            cur.execute(
                "SELECT * FROM business_goals WHERE seller_id = %s ORDER BY id DESC",
                (seller_id,),
            )
            goals = cur.fetchall()
    finally:
        conn.close()

    df_prod = pd.DataFrame(products) if products else pd.DataFrame(
        columns=["id", "product_name", "description", "price", "stock", "category", "image", "status"]
    )
    df_sales = pd.DataFrame(order_items) if order_items else pd.DataFrame(
        columns=["order_id", "product_id", "quantity", "price", "order_status", "city", "created_at"]
    )

    total_orders = int(df_sales["order_id"].nunique()) if not df_sales.empty else 0
    total_units = int(df_sales["quantity"].sum()) if not df_sales.empty else 0
    revenue = float((df_sales["quantity"].astype(float) * df_sales["price"].astype(float)).sum()) if not df_sales.empty else 0.0
    # Estimated profit (preliminary 32% benchmark when exact cost basis isn't recorded in orders)
    estimated_profit = round(revenue * 0.32, 2)
    is_preliminary = total_orders < 3

    demand_map = {}
    for row in demand_rows:
        pid = row["product_id"]
        demand_map.setdefault(pid, {"views": 0, "carts": 0, "wishlists": 0})
        if row["event_type"] == "view":
            demand_map[pid]["views"] += int(row["cnt"])
        elif row["event_type"] == "cart":
            demand_map[pid]["carts"] += int(row["cnt"])
        elif row["event_type"] == "wishlist":
            demand_map[pid]["wishlists"] += int(row["cnt"])

    product_stats = []
    for _, p in df_prod.iterrows():
        pid = int(p["id"])
        sub = df_sales[df_sales["product_id"] == pid] if not df_sales.empty else pd.DataFrame()
        units = int(sub["quantity"].sum()) if not sub.empty else 0
        rev = float((sub["quantity"].astype(float) * sub["price"].astype(float)).sum()) if not sub.empty else 0.0
        img_count = len([s for s in str(p.get("image") or "").split("|") if s.strip()])
        desc_len = len(str(p.get("description") or "").strip())
        d = demand_map.get(pid, {"views": 0, "carts": 0, "wishlists": 0})
        product_stats.append(
            {
                "id": pid,
                "name": p["product_name"],
                "category": p["category"],
                "price": float(p["price"]),
                "stock": int(p["stock"] or 0),
                "units_sold": units,
                "revenue": round(rev, 2),
                "image_count": img_count,
                "description_length": desc_len,
                "demand_signals": d,
            }
        )

    best_selling = sorted([x for x in product_stats if x["units_sold"] > 0], key=lambda x: (-x["revenue"], -x["units_sold"]))[:3]
    low_performing = sorted([x for x in product_stats if x["units_sold"] == 0], key=lambda x: x["id"])[:4]
    low_stock = [x for x in product_stats if x["stock"] <= 5]

    # Customer preferences (top categories & cities from actual orders/demand)
    pref_categories = []
    if not df_sales.empty and not df_prod.empty:
        merged = df_sales.merge(df_prod[["id", "category"]], left_on="product_id", right_on="id", how="left")
        cat_grp = merged.groupby("category")["quantity"].sum().sort_values(ascending=False)
        pref_categories = [{"category": str(k), "units": int(v)} for k, v in cat_grp.items()]
    elif not df_prod.empty:
        cat_cnt = df_prod["category"].value_counts()
        pref_categories = [{"category": str(k), "listings": int(v)} for k, v in cat_cnt.items()]

    # Sales trend by date
    sales_trend = []
    if not df_sales.empty:
        df_sales["day"] = pd.to_datetime(df_sales["created_at"]).dt.strftime("%Y-%m-%d")
        df_sales["line_total"] = df_sales["quantity"].astype(float) * df_sales["price"].astype(float)
        trend_grp = df_sales.groupby("day")["line_total"].sum().sort_index().tail(10)
        sales_trend = [{"date": str(k), "revenue": round(float(v), 2)} for k, v in trend_grp.items()]

    # Actionable AI business recommendations grounded in real MySQL data
    recommendations = []
    if best_selling:
        top = best_selling[0]
        recommendations.append(
            {
                "type": "promote",
                "title": f"Promote & bundle \"{top['name']}\"",
                "detail": f"Your top performer earned ₹{top['revenue']:.0f} across {top['units_sold']} unit(s). Consider creating a 2-pack or festive gift combo with a complementary item.",
            }
        )
    if low_performing:
        sample_low = low_performing[0]
        if sample_low["image_count"] < 3:
            recommendations.append(
                {
                    "type": "images",
                    "title": f"Upgrade photos for \"{sample_low['name']}\"",
                    "detail": f"It currently has {sample_low['image_count']} image(s) and 0 orders. Use AI Product Photo Studio to add 3–4 clean studio angles.",
                }
            )
        if sample_low["description_length"] < 60:
            recommendations.append(
                {
                    "type": "description",
                    "title": f"Enrich description for \"{sample_low['name']}\"",
                    "detail": "Short descriptions convert less often. Use the AI Description Generator to highlight ingredients, dimensions, and gifting appeal.",
                }
            )
    if low_stock:
        names = ", ".join(f"{p['name']} ({p['stock']} left)" for p in low_stock[:3])
        recommendations.append(
            {
                "type": "inventory",
                "title": "Restock low-inventory pieces",
                "detail": f"Running low on: {names}. Prepare fresh stock before weekend demand peaks.",
            }
        )
    if is_preliminary:
        recommendations.append(
            {
                "type": "preliminary_marketing",
                "title": "Preliminary starter marketing plan (low order history)",
                "detail": "Because your studio has fewer than 3 recorded orders so far, focus on sharing 2 listing links in local WhatsApp groups, offering a ₹250–₹450 starter gift box, and requesting first customer reviews.",
            }
        )

    # Update live goal progress from actual metrics
    formatted_goals = []
    for g in goals:
        g_type = g["goal_type"]
        curr = float(g["current_value"] or 0)
        if g_type == "monthly_revenue":
            curr = revenue
        elif g_type == "order_count":
            curr = float(total_orders)
        elif g_type == "product_count":
            curr = float(len(product_stats))
        target = max(1.0, float(g["target_value"] or 1))
        pct = min(100, round((curr / target) * 100, 1))
        plan = []
        try:
            plan = json.loads(g["action_plan_json"]) if g.get("action_plan_json") else []
        except Exception:
            plan = []
        formatted_goals.append(
            {
                "id": g["id"],
                "goal_type": g_type,
                "title": g["title"],
                "target_value": target,
                "current_value": round(curr, 2),
                "progress_pct": pct,
                "target_date": str(g["target_date"]) if g.get("target_date") else None,
                "status": "completed" if pct >= 100 else g["status"],
                "action_plan": plan,
            }
        )

    report = {
        "metrics": {
            "total_sales_units": total_units,
            "total_orders": total_orders,
            "revenue": round(revenue, 2),
            "estimated_profit": estimated_profit,
            "profit_note": "Preliminary estimate at 32% typical handmade margin; enter exact costs in Smart Pricing for product-level margins.",
            "total_products": len(product_stats),
            "low_stock_count": len(low_stock),
        },
        "is_preliminary": is_preliminary,
        "best_selling_products": best_selling,
        "low_performing_products": low_performing,
        "low_stock_products": low_stock,
        "inventory_status": product_stats,
        "customer_preferences": pref_categories,
        "sales_trends": sales_trend,
        "recommendations": recommendations,
        "goals": formatted_goals,
    }
    return report


def build_goal_action_plan(goal_type: str, title: str, target_value: float):
    if goal_type == "monthly_revenue":
        return [
            f"Break ₹{int(target_value)} into weekly targets of ₹{int(target_value / 4)}.",
            "Create at least 1 gift combo priced between ₹450 and ₹750 to lift average order size.",
            "Share your SheTrade listing links with 10 warm contacts every week.",
            "Upgrade top product photos using AI Product Photo Studio.",
        ]
    if goal_type == "order_count":
        return [
            f"Aim for {max(1, round(target_value / 4))} orders per week.",
            "Keep at least 1 affordable entry-level product under ₹300.",
            "Ensure all listings have 4+ clear angles and descriptive keywords for Voice Shopping.",
        ]
    if goal_type == "product_count":
        return [
            f"Schedule 1–2 new listings per week until reaching {int(target_value)} active pieces.",
            "Use Smart Pricing Assistant before publishing each new item.",
            "Use AI Description Generator to add clean titles, bullet features, and search keywords.",
        ]
    return [
        f"Track progress weekly toward: {title}.",
        "Focus on repeat-purchase items and festive bundle offers.",
        "Monitor low-stock alerts so best-sellers stay available.",
    ]

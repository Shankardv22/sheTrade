const db = require("../config/db");
const { generateSellerInsights } = require("../utils/aiEngine");

async function getSellerDashboard(req, res) {
  try {
    const sellerId = req.user.id;
    const [products] = await db.query(
      "SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC",
      [sellerId]
    );

    const [orderItems] = await db.query(
      `SELECT oi.*, o.order_number, o.status AS order_status, o.customer_name, o.customer_phone,
              o.customer_email, o.delivery_address, o.city, o.state, o.pin_code, o.created_at AS order_date
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE COALESCE(oi.seller_id, p.seller_id) = ?
       ORDER BY o.created_at DESC, oi.id DESC`,
      [sellerId]
    );

    const [sellerRows] = await db.query(
      `SELECT s.*, sp.brand_name, sp.tagline, sp.bio, sp.location, sp.craft_category, sp.verified
       FROM sellers s
       LEFT JOIN seller_profiles sp ON sp.seller_id = s.user_id
       WHERE s.user_id = ?`,
      [sellerId]
    );

    // Group order items into seller orders
    const ordersMap = new Map();
    for (const item of orderItems) {
      if (!ordersMap.has(item.order_id)) {
        ordersMap.set(item.order_id, {
          order_id: item.order_id,
          order_number: item.order_number || `ORD-${item.order_id}`,
          customer_name: item.customer_name || "Customer",
          customer_phone: item.customer_phone || "",
          customer_email: item.customer_email || "",
          delivery_address: item.delivery_address || "",
          city: item.city || "",
          state: item.state || "",
          pin_code: item.pin_code || "",
          order_status: item.order_status,
          order_date: item.order_date,
          seller_subtotal: 0,
          items: [],
        });
      }
      const entry = ordersMap.get(item.order_id);
      const lineTotal = Number(item.price) * Number(item.quantity);
      entry.seller_subtotal += lineTotal;
      entry.items.push({
        order_item_id: item.id,
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: Number(item.quantity),
        price: Number(item.price),
        item_status: item.item_status || item.order_status,
      });
    }

    const orders = Array.from(ordersMap.values());
    const insights = generateSellerInsights({ products, orderItems, orders });

    const approvalStatus = sellerRows[0]?.approval_status || "pending";

    res.json({
      success: true,
      approval_status: approvalStatus,
      profile: sellerRows[0] || null,
      stats: insights.summary,
      bestSellers: insights.bestSellers,
      orders,
      insights,
    });
  } catch (error) {
    console.error("Seller dashboard error:", error);
    res.status(500).json({ success: false, message: "Could not load seller dashboard." });
  }
}

async function updateSellerProfile(req, res) {
  try {
    const sellerId = req.user.id;
    const {
      business_name,
      business_description = "",
      business_address = "",
      phone = "",
      city = "",
      state = "",
      craft_specialty = "",
      tagline = "",
    } = req.body;

    if (!business_name || !business_name.trim()) {
      return res.status(400).json({ success: false, message: "Studio or brand name is required." });
    }

    await db.query(
      `INSERT INTO sellers (user_id, business_name, business_description, business_address, phone, city, state, craft_specialty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         business_name = VALUES(business_name),
         business_description = VALUES(business_description),
         business_address = VALUES(business_address),
         phone = VALUES(phone),
         city = VALUES(city),
         state = VALUES(state),
         craft_specialty = VALUES(craft_specialty)`,
      [
        sellerId,
        business_name.trim(),
        business_description.trim(),
        business_address.trim(),
        phone.trim() || null,
        city.trim() || null,
        state.trim() || null,
        craft_specialty.trim() || null,
      ]
    );

    const location = [city, state].filter(Boolean).join(", ") || business_address || "India";
    await db.query(
      `INSERT INTO seller_profiles (seller_id, brand_name, tagline, bio, location, craft_category, verified)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         brand_name = VALUES(brand_name),
         tagline = VALUES(tagline),
         bio = VALUES(bio),
         location = VALUES(location),
         craft_category = VALUES(craft_category)`,
      [
        sellerId,
        business_name.trim(),
        tagline.trim() || "Handcrafted in small batches",
        business_description.trim(),
        location,
        craft_specialty.trim() || "Artisanal Handmade",
      ]
    );

    res.json({ success: true, message: "Seller studio profile updated." });
  } catch (error) {
    console.error("Update seller profile error:", error);
    res.status(500).json({ success: false, message: "Could not update seller profile." });
  }
}

async function updateSellerOrderStatus(req, res) {
  try {
    const orderId = Number(req.params.orderId);
    const { status } = req.body;
    const allowed = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];

    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid order status." });
    }

    // Verify seller owns at least one item in this order
    const [owned] = await db.query(
      `SELECT oi.id FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ? AND COALESCE(oi.seller_id, p.seller_id) = ?`,
      [orderId, req.user.id]
    );

    if (owned.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You can only update orders containing your products.",
      });
    }

    await db.query(
      "UPDATE order_items SET item_status = ? WHERE order_id = ? AND id IN (?)",
      [status, orderId, owned.map((r) => r.id)]
    );
    await db.query("UPDATE orders SET status = ? WHERE id = ?", [status, orderId]);

    res.json({ success: true, message: `Order updated to ${status}.` });
  } catch (error) {
    console.error("Seller order status error:", error);
    res.status(500).json({ success: false, message: "Could not update order status." });
  }
}

module.exports = { getSellerDashboard, updateSellerProfile, updateSellerOrderStatus };

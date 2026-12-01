const bcrypt = require("bcryptjs");
const db = require("../config/db");

const FREE_SHIPPING_THRESHOLD = 999;
const STANDARD_DELIVERY_CHARGE = 79;

async function createOrder(req, res) {
  const connection = await db.getConnection();
  try {
    const {
      customer_name,
      customer_phone,
      customer_email,
      delivery_address,
      city,
      state,
      pin_code,
      items = [],
      notes = "",
      save_address = false,
    } = req.body;

    if (
      !customer_name?.trim() ||
      !customer_phone?.trim() ||
      !customer_email?.trim() ||
      !delivery_address?.trim() ||
      !city?.trim() ||
      !state?.trim() ||
      !pin_code?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all delivery and contact details.",
      });
    }

    if (!/^\d{10}$/.test(customer_phone.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    if (!/^\d{6}$/.test(pin_code.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit PIN code.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your order has no items.",
      });
    }

    await connection.beginTransaction();

    // Resolve buyer_id (logged-in user or guest customer linked by email)
    let buyerId = req.user?.id || null;
    if (!buyerId) {
      const cleanEmail = customer_email.trim().toLowerCase();
      const [existingUsers] = await connection.query(
        "SELECT id FROM users WHERE email = ? LIMIT 1",
        [cleanEmail]
      );
      if (existingUsers.length > 0) {
        buyerId = existingUsers[0].id;
      } else {
        const tempHash = await bcrypt.hash(`guest_${Date.now()}_${Math.random()}`, 8);
        const [newUser] = await connection.query(
          "INSERT INTO users (name, email, phone, password, role, status) VALUES (?, ?, ?, ?, 'buyer', 'active')",
          [customer_name.trim(), cleanEmail, customer_phone.trim(), tempHash]
        );
        buyerId = newUser.insertId;
        await connection.query(
          "INSERT IGNORE INTO customers (user_id, full_name, phone, email, city, state) VALUES (?, ?, ?, ?, ?, ?)",
          [buyerId, customer_name.trim(), customer_phone.trim(), cleanEmail, city.trim(), state.trim()]
        );
      }
    }

    // Lock product rows, verify stock, and compute authoritative subtotal
    let subtotal = 0;
    const verifiedItems = [];

    for (const rawItem of items) {
      const productId = Number(rawItem.product_id || rawItem.id);
      const quantity = parseInt(rawItem.quantity, 10);

      if (!productId || !Number.isInteger(quantity) || quantity <= 0) {
        await connection.rollback();
        return res.status(400).json({
          success: false,
          message: "Invalid item or quantity in order.",
        });
      }

      const [prodRows] = await connection.query(
        "SELECT id, seller_id, product_name, price, stock, status FROM products WHERE id = ? FOR UPDATE",
        [productId]
      );

      if (prodRows.length === 0 || prodRows[0].status !== "active") {
        await connection.rollback();
        return res.status(404).json({
          success: false,
          message: `Product #${productId} is no longer available.`,
        });
      }

      const product = prodRows[0];
      if (Number(product.stock) < quantity) {
        await connection.rollback();
        return res.status(409).json({
          success: false,
          message: `Insufficient stock for "${product.product_name}". Only ${product.stock} left.`,
        });
      }

      subtotal += Number(product.price) * quantity;
      verifiedItems.push({
        product_id: product.id,
        seller_id: product.seller_id,
        product_name: product.product_name,
        quantity,
        price: Number(product.price),
      });

      await connection.query("UPDATE products SET stock = stock - ? WHERE id = ?", [
        quantity,
        product.id,
      ]);
    }

    const deliveryCharge = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE;
    const totalAmount = Number((subtotal + deliveryCharge).toFixed(2));
    const orderNumber = `ST-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    const [orderRes] = await connection.query(
      `INSERT INTO orders
       (order_number, buyer_id, subtotal, delivery_charge, total_amount, status, payment_method, payment_status,
        customer_name, customer_phone, customer_email, delivery_address, city, state, pin_code, notes)
       VALUES (?, ?, ?, ?, ?, 'Pending', 'Demo Checkout', 'Demo Order (No Gateway Connected)', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        buyerId,
        subtotal.toFixed(2),
        deliveryCharge.toFixed(2),
        totalAmount.toFixed(2),
        customer_name.trim(),
        customer_phone.trim(),
        customer_email.trim().toLowerCase(),
        delivery_address.trim(),
        city.trim(),
        state.trim(),
        pin_code.trim(),
        notes.trim() || null,
      ]
    );
    const orderId = orderRes.insertId;

    for (const item of verifiedItems) {
      await connection.query(
        `INSERT INTO order_items (order_id, product_id, seller_id, product_name, quantity, price, item_status)
         VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
        [orderId, item.product_id, item.seller_id, item.product_name, item.quantity, item.price]
      );
      await connection.query(
        "INSERT INTO browsing_events (user_id, product_id, event_type) VALUES (?, ?, 'purchase')",
        [buyerId, item.product_id]
      );
    }

    if (save_address && req.user) {
      await connection.query(
        `INSERT INTO addresses (user_id, full_name, phone, email, address_line, city, state, pin_code, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          req.user.id,
          customer_name.trim(),
          customer_phone.trim(),
          customer_email.trim().toLowerCase(),
          delivery_address.trim(),
          city.trim(),
          state.trim(),
          pin_code.trim(),
        ]
      );
    }

    // Clear DB cart if logged in
    if (req.user) {
      const [carts] = await connection.query("SELECT id FROM cart WHERE buyer_id = ?", [req.user.id]);
      if (carts.length > 0) {
        await connection.query("DELETE FROM cart_items WHERE cart_id = ?", [carts[0].id]);
      }
    }

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Demo order placed successfully. No real payment was charged.",
      order: {
        id: orderId,
        order_number: orderNumber,
        subtotal: Number(subtotal.toFixed(2)),
        delivery_charge: deliveryCharge,
        total_amount: totalAmount,
        status: "Pending",
        payment_status: "Demo Order (No Gateway Connected)",
        items: verifiedItems,
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error("Create order error:", error);
    res.status(500).json({ success: false, message: "Could not complete order." });
  } finally {
    connection.release();
  }
}

async function getMyOrders(req, res) {
  try {
    const [orders] = await db.query(
      "SELECT * FROM orders WHERE buyer_id = ? ORDER BY created_at DESC, id DESC",
      [req.user.id]
    );
    if (orders.length === 0) {
      return res.json({ success: true, orders: [] });
    }
    const orderIds = orders.map((o) => o.id);
    const [items] = await db.query(
      `SELECT oi.*, p.image
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id IN (?)`,
      [orderIds]
    );

    const itemsByOrder = new Map();
    for (const item of items) {
      if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
      const firstImg = (item.image || "")
        .split("|")
        .map((s) => s.trim())
        .find((s) => s && !s.includes("unsplash.com"));
      itemsByOrder.get(item.order_id).push({
        ...item,
        price: Number(item.price),
        image: firstImg || "/images/fallback-product.svg",
      });
    }

    const formatted = orders.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal || o.total_amount),
      delivery_charge: Number(o.delivery_charge || 0),
      total_amount: Number(o.total_amount),
      items: itemsByOrder.get(o.id) || [],
    }));

    res.json({ success: true, orders: formatted });
  } catch (error) {
    console.error("My orders error:", error);
    res.status(500).json({ success: false, message: "Could not fetch order history." });
  }
}

async function trackOrderByNumber(req, res) {
  try {
    const { orderNumber } = req.params;
    const [orders] = await db.query(
      "SELECT id, order_number, status, payment_status, subtotal, delivery_charge, total_amount, city, state, created_at FROM orders WHERE order_number = ?",
      [orderNumber]
    );
    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }
    const order = orders[0];
    const [items] = await db.query(
      "SELECT product_id, product_name, quantity, price, item_status FROM order_items WHERE order_id = ?",
      [order.id]
    );
    res.json({ success: true, order: { ...order, items } });
  } catch (error) {
    console.error("Track order error:", error);
    res.status(500).json({ success: false, message: "Could not track order." });
  }
}

module.exports = { createOrder, getMyOrders, trackOrderByNumber };

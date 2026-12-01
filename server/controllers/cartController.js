const db = require("../config/db");
const { fetchImagesMap, hydrateProductRow } = require("./productController");

async function ensureCart(buyerId) {
  const [carts] = await db.query("SELECT id FROM cart WHERE buyer_id = ? LIMIT 1", [buyerId]);
  if (carts.length > 0) return carts[0].id;
  const [res] = await db.query("INSERT INTO cart (buyer_id) VALUES (?)", [buyerId]);
  return res.insertId;
}

async function getCart(req, res) {
  try {
    const cartId = await ensureCart(req.user.id);
    const [rows] = await db.query(
      `SELECT ci.id AS cart_item_id, ci.quantity,
              p.*, u.name AS seller_name, sp.brand_name
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE ci.cart_id = ?
       ORDER BY ci.id DESC`,
      [cartId]
    );

    const imgMap = await fetchImagesMap(rows.map((r) => r.id));
    const items = rows.map((r) => ({
      ...hydrateProductRow(r, imgMap),
      cart_item_id: r.cart_item_id,
      quantity: Number(r.quantity),
    }));

    res.json({ success: true, items });
  } catch (error) {
    console.error("Get cart error:", error);
    res.status(500).json({ success: false, message: "Could not load cart." });
  }
}

async function addToCart(req, res) {
  try {
    const { product_id, quantity = 1 } = req.body;
    const qty = Math.max(1, parseInt(quantity, 10) || 1);

    const [products] = await db.query(
      "SELECT id, stock, status FROM products WHERE id = ?",
      [product_id]
    );
    if (products.length === 0 || products[0].status !== "active") {
      return res.status(404).json({ success: false, message: "Product unavailable." });
    }
    if (products[0].stock <= 0) {
      return res.status(400).json({ success: false, message: "Product is out of stock." });
    }

    const cartId = await ensureCart(req.user.id);
    await db.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = LEAST(?, quantity + VALUES(quantity))`,
      [cartId, product_id, Math.min(qty, products[0].stock), products[0].stock]
    );

    db.query(
      "INSERT INTO browsing_events (user_id, product_id, event_type) VALUES (?, ?, 'cart')",
      [req.user.id, product_id]
    ).catch(() => {});

    return getCart(req, res);
  } catch (error) {
    console.error("Add to cart error:", error);
    res.status(500).json({ success: false, message: "Could not add item to cart." });
  }
}

async function updateCartItem(req, res) {
  try {
    const productId = Number(req.params.productId);
    const qty = parseInt(req.body.quantity, 10);
    const cartId = await ensureCart(req.user.id);

    if (!Number.isFinite(qty) || qty <= 0) {
      await db.query("DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?", [
        cartId,
        productId,
      ]);
      return getCart(req, res);
    }

    const [products] = await db.query("SELECT stock FROM products WHERE id = ?", [productId]);
    const maxStock = products[0]?.stock ?? qty;
    const clampedQty = Math.min(qty, Math.max(1, maxStock));

    await db.query(
      "UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?",
      [clampedQty, cartId, productId]
    );
    return getCart(req, res);
  } catch (error) {
    console.error("Update cart error:", error);
    res.status(500).json({ success: false, message: "Could not update cart." });
  }
}

async function removeFromCart(req, res) {
  try {
    const productId = Number(req.params.productId);
    const cartId = await ensureCart(req.user.id);
    await db.query("DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?", [
      cartId,
      productId,
    ]);
    return getCart(req, res);
  } catch (error) {
    console.error("Remove cart error:", error);
    res.status(500).json({ success: false, message: "Could not remove item." });
  }
}

async function mergeGuestCart(req, res) {
  try {
    const { items = [] } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return getCart(req, res);
    }
    const cartId = await ensureCart(req.user.id);
    for (const item of items) {
      const pid = Number(item.product_id || item.id);
      const qty = Math.max(1, parseInt(item.quantity, 10) || 1);
      if (!pid) continue;
      const [prods] = await db.query(
        "SELECT id, stock FROM products WHERE id = ? AND status = 'active' AND stock > 0",
        [pid]
      );
      if (prods.length === 0) continue;
      await db.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = LEAST(?, GREATEST(quantity, VALUES(quantity)))`,
        [cartId, pid, Math.min(qty, prods[0].stock), prods[0].stock]
      );
    }
    return getCart(req, res);
  } catch (error) {
    console.error("Merge cart error:", error);
    res.status(500).json({ success: false, message: "Could not sync cart." });
  }
}

module.exports = { getCart, addToCart, updateCartItem, removeFromCart, mergeGuestCart };

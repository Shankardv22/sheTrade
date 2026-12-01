const db = require("../config/db");
const { fetchImagesMap, hydrateProductRow } = require("./productController");

async function getWishlist(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT p.*, u.name AS seller_name, sp.brand_name
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE w.buyer_id = ?
       ORDER BY w.id DESC`,
      [req.user.id]
    );
    const imgMap = await fetchImagesMap(rows.map((r) => r.id));
    const items = rows.map((r) => hydrateProductRow(r, imgMap));
    res.json({ success: true, items });
  } catch (error) {
    console.error("Get wishlist error:", error);
    res.status(500).json({ success: false, message: "Could not load wishlist." });
  }
}

async function toggleWishlist(req, res) {
  try {
    const productId = Number(req.body.product_id || req.params.productId);
    if (!productId) {
      return res.status(400).json({ success: false, message: "Product ID is required." });
    }

    const [existing] = await db.query(
      "SELECT id FROM wishlists WHERE buyer_id = ? AND product_id = ?",
      [req.user.id, productId]
    );

    let saved = false;
    if (existing.length > 0) {
      await db.query("DELETE FROM wishlists WHERE id = ?", [existing[0].id]);
      saved = false;
    } else {
      await db.query("INSERT INTO wishlists (buyer_id, product_id) VALUES (?, ?)", [
        req.user.id,
        productId,
      ]);
      saved = true;
      db.query(
        "INSERT INTO browsing_events (user_id, product_id, event_type) VALUES (?, ?, 'wishlist')",
        [req.user.id, productId]
      ).catch(() => {});
    }

    const [rows] = await db.query(
      `SELECT p.*, u.name AS seller_name, sp.brand_name
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE w.buyer_id = ?
       ORDER BY w.id DESC`,
      [req.user.id]
    );
    const imgMap = await fetchImagesMap(rows.map((r) => r.id));
    const items = rows.map((r) => hydrateProductRow(r, imgMap));

    res.json({ success: true, saved, items });
  } catch (error) {
    console.error("Toggle wishlist error:", error);
    res.status(500).json({ success: false, message: "Could not update wishlist." });
  }
}

module.exports = { getWishlist, toggleWishlist };

const db = require("../config/db");

async function listProductReviews(req, res) {
  try {
    const productId = Number(req.params.productId);
    const [reviews] = await db.query(
      `SELECT r.*, u.name AS reviewer_name
       FROM reviews r
       JOIN users u ON u.id = r.buyer_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [productId]
    );
    res.json({ success: true, reviews });
  } catch (error) {
    console.error("List reviews error:", error);
    res.status(500).json({ success: false, message: "Could not load reviews." });
  }
}

async function createReview(req, res) {
  try {
    const productId = Number(req.params.productId);
    const { rating, comment = "" } = req.body;
    const numericRating = parseInt(rating, 10);

    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be a whole number from 1 to 5.",
      });
    }

    const [products] = await db.query("SELECT id FROM products WHERE id = ?", [productId]);
    if (products.length === 0) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    await db.query(
      "INSERT INTO reviews (buyer_id, product_id, rating, comment) VALUES (?, ?, ?, ?)",
      [req.user.id, productId, numericRating, comment.trim()]
    );

    const [reviews] = await db.query(
      `SELECT r.*, u.name AS reviewer_name
       FROM reviews r
       JOIN users u ON u.id = r.buyer_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [productId]
    );

    res.status(201).json({ success: true, message: "Review submitted.", reviews });
  } catch (error) {
    console.error("Create review error:", error);
    res.status(500).json({ success: false, message: "Could not submit review." });
  }
}

module.exports = { listProductReviews, createReview };

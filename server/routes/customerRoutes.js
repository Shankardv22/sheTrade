const express = require("express");
const db = require("../config/db");

const router = express.Router();

// Newsletter subscription saved to MySQL
router.post("/newsletter", async (req, res) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }
    await db.query(
      "INSERT IGNORE INTO newsletter_subscribers (email) VALUES (?)",
      [email]
    );
    res.status(201).json({
      success: true,
      message: "Thank you for subscribing to SheTrade dispatches.",
    });
  } catch (error) {
    console.error("Newsletter error:", error);
    res.status(500).json({ success: false, message: "Could not subscribe right now." });
  }
});

// Public curated seller stories
router.get("/artisans", async (req, res) => {
  try {
    const [artisans] = await db.query(
      `SELECT sp.seller_id, sp.brand_name, sp.tagline, sp.bio, sp.location, sp.craft_category,
              (SELECT COUNT(*) FROM products p WHERE p.seller_id = sp.seller_id AND p.status = 'active') AS product_count
       FROM seller_profiles sp
       JOIN sellers s ON s.user_id = sp.seller_id
       WHERE COALESCE(s.approval_status, 'approved') = 'approved'
       ORDER BY sp.id ASC`
    );
    res.json({ success: true, artisans });
  } catch (error) {
    console.error("Artisans error:", error);
    res.status(500).json({ success: false, message: "Could not load artisans." });
  }
});

module.exports = router;

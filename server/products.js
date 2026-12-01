const express = require("express");
const mysql = require("mysql2/promise");
const jwt = require("jsonwebtoken");

const router = express.Router();

const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "shetrade",
});

// Verify login token and seller role
function verifySeller(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Login required",
    });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "seller") {
      return res.status(403).json({
        success: false,
        message: "Only sellers can perform this action",
      });
    }

    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}

// ADD PRODUCT
router.post("/add", verifySeller, async (req, res) => {
  try {
    const { product_name, description, price, stock, category, image } =
      req.body;

    if (
      !product_name ||
      !price ||
      Number(price) <= 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid product details",
      });
    }

    const [result] = await db.query(
      `INSERT INTO products
            (seller_id, product_name, description, price, stock, category, image)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        product_name,
        description || "",
        price,
        stock,
        category || "",
        image || "",
      ],
    );

    res.status(201).json({
      success: true,
      message: "Product added successfully",
      productId: result.insertId,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Could not add product",
    });
  }
});

// VIEW ALL PRODUCTS
router.get("/", async (req, res) => {
  try {
    const [products] = await db.query(
      `SELECT p.*, u.name AS seller_name
             FROM products p
             JOIN users u ON p.seller_id = u.id
             ORDER BY p.id DESC`,
    );

    res.json({
      success: true,
      products,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Could not fetch products",
    });
  }
});

// VIEW SELLER'S PRODUCTS
router.get("/my-products", verifySeller, async (req, res) => {
  try {
    const [products] = await db.query(
      "SELECT * FROM products WHERE seller_id = ? ORDER BY id DESC",
      [req.user.id],
    );

    res.json({ success: true, products });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Could not fetch your products",
    });
  }
});

// UPDATE PRODUCT
router.put("/update/:id", verifySeller, async (req, res) => {
  try {
    const { product_name, description, price, stock, category, image } =
      req.body;

    if (
      !product_name ||
      !Number.isFinite(Number(price)) ||
      Number(price) <= 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid product details",
      });
    }

    const [result] = await db.query(
      `UPDATE products
             SET product_name = ?, description = ?, price = ?,
                 stock = ?, category = ?, image = ?
             WHERE id = ? AND seller_id = ?`,
      [
        product_name,
        description || "",
        price,
        stock,
        category || "",
        image || "",
        req.params.id,
        req.user.id,
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      message: "Product updated successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Could not update product",
    });
  }
});

// DELETE PRODUCT
router.delete("/delete/:id", verifySeller, async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM products WHERE id = ? AND seller_id = ?",
      [req.params.id, req.user.id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Could not delete product",
    });
  }
});

module.exports = router;

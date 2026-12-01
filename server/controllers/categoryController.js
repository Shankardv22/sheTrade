const db = require("../config/db");

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function listCategories(req, res) {
  try {
    const [categories] = await db.query(
      `SELECT c.*,
              (SELECT COUNT(*) FROM products p WHERE p.category = c.category_name AND p.status = 'active') AS product_count
       FROM categories c
       ORDER BY c.display_order ASC, c.id ASC`
    );
    res.json({ success: true, categories });
  } catch (error) {
    console.error("List categories error:", error);
    res.status(500).json({ success: false, message: "Could not fetch categories." });
  }
}

async function createCategory(req, res) {
  try {
    const { category_name, description = "", image = "/images/craft-1.jpg", display_order = 0 } =
      req.body;
    if (!category_name || !category_name.trim()) {
      return res.status(400).json({ success: false, message: "Category name is required." });
    }
    const slug = slugify(category_name);
    const [result] = await db.query(
      `INSERT INTO categories (category_name, slug, description, image, display_order)
       VALUES (?, ?, ?, ?, ?)`,
      [category_name.trim(), slug, description.trim(), image, Number(display_order) || 0]
    );
    res.status(201).json({
      success: true,
      message: "Category created.",
      categoryId: result.insertId,
    });
  } catch (error) {
    console.error("Create category error:", error);
    res.status(500).json({ success: false, message: "Could not create category." });
  }
}

async function updateCategory(req, res) {
  try {
    const { category_name, description = "", image = "", display_order = 0 } = req.body;
    if (!category_name || !category_name.trim()) {
      return res.status(400).json({ success: false, message: "Category name is required." });
    }
    await db.query(
      `UPDATE categories
       SET category_name = ?, slug = ?, description = ?, image = COALESCE(NULLIF(?, ''), image), display_order = ?
       WHERE id = ?`,
      [
        category_name.trim(),
        slugify(category_name),
        description.trim(),
        image,
        Number(display_order) || 0,
        req.params.id,
      ]
    );
    res.json({ success: true, message: "Category updated." });
  } catch (error) {
    console.error("Update category error:", error);
    res.status(500).json({ success: false, message: "Could not update category." });
  }
}

async function deleteCategory(req, res) {
  try {
    await db.query("DELETE FROM categories WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: "Category deleted." });
  } catch (error) {
    console.error("Delete category error:", error);
    res.status(500).json({ success: false, message: "Could not delete category." });
  }
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };

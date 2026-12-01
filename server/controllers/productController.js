const db = require("../config/db");

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function hydrateProductRow(row, imagesMap) {
  const dbImgs = imagesMap.get(row.id) || [];
  const rawPipeImgs = (row.image || "")
    .split("|")
    .map((s) => s.trim())
    .filter((s) => s && !s.includes("unsplash.com"));

  const mergedImages = dbImgs.length > 0 ? dbImgs : rawPipeImgs.length > 0 ? rawPipeImgs : ["/images/fallback-product.svg"];

  return {
    id: row.id,
    seller_id: row.seller_id,
    product_name: row.product_name,
    slug: row.slug || slugify(row.product_name),
    description: row.description || "",
    price: Number(row.price),
    stock: Number(row.stock || 0),
    category: row.category || "Handmade Crafts",
    category_id: row.category_id || null,
    image: mergedImages[0],
    images: mergedImages,
    seller_name: row.brand_name || row.seller_name || "Women Artisan Studio",
    seller_location: row.seller_location || "India",
    seller_bio: row.seller_bio || "",
    is_featured: Boolean(row.is_featured),
    is_best_seller: Boolean(row.is_best_seller),
    is_new_arrival: Boolean(row.is_new_arrival),
    status: row.status || "active",
    avg_rating: row.avg_rating ? Number(Number(row.avg_rating).toFixed(1)) : 4.8,
    review_count: Number(row.review_count || 0),
    created_at: row.created_at,
  };
}

async function fetchImagesMap(productIds) {
  const map = new Map();
  if (!productIds.length) return map;
  const [rows] = await db.query(
    `SELECT product_id, image_url
     FROM product_images
     WHERE product_id IN (?)
     ORDER BY is_primary DESC, sort_order ASC, id ASC`,
    [productIds]
  );
  for (const r of rows) {
    if (!map.has(r.product_id)) map.set(r.product_id, []);
    map.get(r.product_id).push(r.image_url);
  }
  return map;
}

async function listProducts(req, res) {
  try {
    const {
      search = "",
      category = "",
      parentCategory = "",
      minPrice = "",
      maxPrice = "",
      sort = "newest",
      featured = "",
      bestSeller = "",
      newArrival = "",
      trending = "",
    } = req.query;

    const conditions = ["p.status = 'active'"];
    const params = [];

    if (search.trim()) {
      conditions.push(
        "(p.product_name LIKE ? OR p.description LIKE ? OR p.category LIKE ? OR p.parent_category LIKE ?)"
      );
      const like = `%${search.trim()}%`;
      params.push(like, like, like, like);
    }

    if (parentCategory && parentCategory !== "All") {
      conditions.push("p.parent_category = ?");
      params.push(parentCategory);
    }

    if (category && category !== "All") {
      conditions.push("(p.category = ? OR p.parent_category = ?)");
      params.push(category, category);
    }

    if (minPrice !== "" && Number.isFinite(Number(minPrice))) {
      conditions.push("p.price >= ?");
      params.push(Number(minPrice));
    }

    if (maxPrice !== "" && Number.isFinite(Number(maxPrice))) {
      conditions.push("p.price <= ?");
      params.push(Number(maxPrice));
    }

    if (featured === "true" || featured === "1") conditions.push("p.is_featured = 1");
    if (bestSeller === "true" || bestSeller === "1") conditions.push("p.is_best_seller = 1");
    if (newArrival === "true" || newArrival === "1") conditions.push("p.is_new_arrival = 1");
    if (trending === "true" || trending === "1") conditions.push("p.is_trending = 1");

    let orderBy = "p.id DESC";
    if (sort === "price_asc") orderBy = "p.price ASC, p.id DESC";
    else if (sort === "price_desc") orderBy = "p.price DESC, p.id DESC";
    else if (sort === "best_selling") orderBy = "p.is_best_seller DESC, p.id DESC";

    const [rows] = await db.query(
      `SELECT p.*,
              u.name AS seller_name,
              sp.brand_name,
              sp.location AS seller_location,
              sp.bio AS seller_bio,
              (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
              (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
       FROM products p
       JOIN users u ON p.seller_id = u.id
       LEFT JOIN sellers s ON s.user_id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE ${conditions.join(" AND ")}
         AND COALESCE(s.approval_status, 'approved') = 'approved'
       ORDER BY ${orderBy}`,
      params
    );

    const imagesMap = await fetchImagesMap(rows.map((r) => r.id));
    const products = rows.map((r) => hydrateProductRow(r, imagesMap));

    res.json({ success: true, products });
  } catch (error) {
    console.error("List products error:", error);
    res.status(500).json({ success: false, message: "Could not fetch products." });
  }
}

async function getProductById(req, res) {
  try {
    const productId = Number(req.params.id);
    const [rows] = await db.query(
      `SELECT p.*,
              u.name AS seller_name,
              sp.brand_name,
              sp.location AS seller_location,
              sp.bio AS seller_bio,
              sp.tagline AS seller_tagline,
              COALESCE(s.approval_status, 'approved') AS seller_approval_status,
              (SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
              (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
       FROM products p
       JOIN users u ON p.seller_id = u.id
       LEFT JOIN sellers s ON s.user_id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE p.id = ? AND p.status = 'active' AND COALESCE(s.approval_status, 'approved') = 'approved'`,
      [productId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    const imagesMap = await fetchImagesMap([productId]);
    const product = hydrateProductRow(rows[0], imagesMap);
    product.seller_tagline = rows[0].seller_tagline || "Handcrafted in small batches";

    const [reviews] = await db.query(
      `SELECT r.*, u.name AS reviewer_name
       FROM reviews r
       JOIN users u ON u.id = r.buyer_id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [productId]
    );

    const [relatedRows] = await db.query(
      `SELECT p.*, u.name AS seller_name, sp.brand_name
       FROM products p
       JOIN users u ON p.seller_id = u.id
       LEFT JOIN sellers s ON s.user_id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE p.id != ? AND p.status = 'active' AND COALESCE(s.approval_status, 'approved') = 'approved'
       ORDER BY (p.category = ?) DESC, p.is_best_seller DESC, p.id DESC
       LIMIT 4`,
      [productId, product.category]
    );
    const relImgMap = await fetchImagesMap(relatedRows.map((r) => r.id));
    const related = relatedRows.map((r) => hydrateProductRow(r, relImgMap));

    // Record browsing event asynchronously if requested
    if (req.user) {
      db.query(
        "INSERT INTO browsing_events (user_id, product_id, event_type) VALUES (?, ?, 'view')",
        [req.user.id, productId]
      ).catch(() => {});
    }

    res.json({ success: true, product, reviews, related });
  } catch (error) {
    console.error("Get product error:", error);
    res.status(500).json({ success: false, message: "Could not load product." });
  }
}

async function getMyProducts(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT p.*, u.name AS seller_name, sp.brand_name
       FROM products p
       JOIN users u ON p.seller_id = u.id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE p.seller_id = ?
       ORDER BY p.id DESC`,
      [req.user.id]
    );
    const imagesMap = await fetchImagesMap(rows.map((r) => r.id));
    const products = rows.map((r) => hydrateProductRow(r, imagesMap));
    res.json({ success: true, products });
  } catch (error) {
    console.error("My products error:", error);
    res.status(500).json({ success: false, message: "Could not fetch your products." });
  }
}

async function createProduct(req, res) {
  const connection = await db.getConnection();
  try {
    const {
      product_name,
      description = "",
      price,
      stock,
      category = "Handmade Crafts",
      image = "",
      images = [],
      is_featured = false,
      is_best_seller = false,
      is_new_arrival = true,
    } = req.body;

    if (
      !product_name ||
      !Number.isFinite(Number(price)) ||
      Number(price) <= 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter valid product name, positive price, and non-negative stock.",
      });
    }

    const imageList = Array.isArray(images) && images.length > 0
      ? images.map((s) => String(s).trim()).filter(Boolean)
      : String(image || "")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);

    const finalImages = imageList.length > 0 ? imageList : ["/images/fallback-product.svg"];

    await connection.beginTransaction();

    const [catRows] = await connection.query(
      "SELECT id FROM categories WHERE category_name = ? LIMIT 1",
      [category]
    );
    const categoryId = catRows[0]?.id || null;
    const slug = `${slugify(product_name)}-${Date.now().toString().slice(-5)}`;

    const [result] = await connection.query(
      `INSERT INTO products
       (seller_id, product_name, slug, description, price, stock, category, category_id, image, is_featured, is_best_seller, is_new_arrival, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        req.user.id,
        product_name.trim(),
        slug,
        description.trim(),
        Number(price),
        Number(stock),
        category.trim(),
        categoryId,
        finalImages.join("|"),
        is_featured ? 1 : 0,
        is_best_seller ? 1 : 0,
        is_new_arrival ? 1 : 0,
      ]
    );
    const productId = result.insertId;

    for (let i = 0; i < finalImages.length; i++) {
      await connection.query(
        `INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary)
         VALUES (?, ?, ?, ?, ?)`,
        [productId, finalImages[i], `${product_name.trim()} view ${i + 1}`, i, i === 0 ? 1 : 0]
      );
    }

    await connection.commit();
    const aiUrl = process.env.AI_SERVICE_URL || "http://localhost:8001";
    fetch(`${aiUrl}/ai/visual-search/reindex`, { method: "POST" }).catch(() => {});

    res.status(201).json({
      success: true,
      message: "Product added successfully.",
      productId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Create product error:", error);
    res.status(500).json({ success: false, message: "Could not add product." });
  } finally {
    connection.release();
  }
}

async function updateProduct(req, res) {
  const connection = await db.getConnection();
  try {
    const productId = Number(req.params.id);
    const {
      product_name,
      description = "",
      price,
      stock,
      category = "Handmade Crafts",
      image = "",
      images = [],
      status = "active",
    } = req.body;

    if (
      !product_name ||
      !Number.isFinite(Number(price)) ||
      Number(price) <= 0 ||
      !Number.isInteger(Number(stock)) ||
      Number(stock) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter valid product details.",
      });
    }

    const imageList = Array.isArray(images) && images.length > 0
      ? images.map((s) => String(s).trim()).filter(Boolean)
      : String(image || "")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);

    await connection.beginTransaction();

    const whereClause =
      req.user.role === "admin" ? "WHERE id = ?" : "WHERE id = ? AND seller_id = ?";
    const whereParams = req.user.role === "admin" ? [productId] : [productId, req.user.id];

    const [catRows] = await connection.query(
      "SELECT id FROM categories WHERE category_name = ? LIMIT 1",
      [category]
    );
    const categoryId = catRows[0]?.id || null;

    const [result] = await connection.query(
      `UPDATE products
       SET product_name = ?, description = ?, price = ?, stock = ?, category = ?, category_id = ?,
           image = COALESCE(NULLIF(?, ''), image), status = ?
       ${whereClause}`,
      [
        product_name.trim(),
        description.trim(),
        Number(price),
        Number(stock),
        category.trim(),
        categoryId,
        imageList.join("|"),
        ["active", "inactive"].includes(status) ? status : "active",
        ...whereParams,
      ]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    if (imageList.length > 0) {
      await connection.query("DELETE FROM product_images WHERE product_id = ?", [productId]);
      for (let i = 0; i < imageList.length; i++) {
        await connection.query(
          `INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary)
           VALUES (?, ?, ?, ?, ?)`,
          [productId, imageList[i], `${product_name.trim()} view ${i + 1}`, i, i === 0 ? 1 : 0]
        );
      }
    }

    await connection.commit();
    const aiUrl = process.env.AI_SERVICE_URL || "http://localhost:8001";
    fetch(`${aiUrl}/ai/visual-search/reindex`, { method: "POST" }).catch(() => {});

    res.json({ success: true, message: "Product updated successfully." });
  } catch (error) {
    await connection.rollback();
    console.error("Update product error:", error);
    res.status(500).json({ success: false, message: "Could not update product." });
  } finally {
    connection.release();
  }
}

async function deleteProduct(req, res) {
  try {
    const productId = Number(req.params.id);
    const whereClause =
      req.user.role === "admin" ? "WHERE id = ?" : "WHERE id = ? AND seller_id = ?";
    const whereParams = req.user.role === "admin" ? [productId] : [productId, req.user.id];

    const [result] = await db.query(`DELETE FROM products ${whereClause}`, whereParams);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }
    res.json({ success: true, message: "Product deleted successfully." });
  } catch (error) {
    console.error("Delete product error:", error);
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return res.status(409).json({
        success: false,
        message: "This product is linked to existing orders. Set its status to inactive instead.",
      });
    }
    res.status(500).json({ success: false, message: "Could not delete product." });
  }
}

async function uploadProductImages(req, res) {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: "No images uploaded." });
    }
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const urls = req.files.map((file) => `${baseUrl}/uploads/${file.filename}`);
    res.status(201).json({
      success: true,
      message: `${urls.length} image(s) uploaded.`,
      urls,
    });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ success: false, message: "Image upload failed." });
  }
}

module.exports = {
  listProducts,
  getProductById,
  getMyProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  hydrateProductRow,
  fetchImagesMap,
};

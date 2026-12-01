const bcrypt = require("bcryptjs");
const db = require("./db");

async function columnExists(tableName, columnName) {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS cnt
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return rows[0].cnt > 0;
}

async function indexExists(tableName, indexName) {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS cnt
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tableName, indexName]
  );
  return rows[0].cnt > 0;
}

async function addColumnIfMissing(tableName, columnName, definition) {
  const exists = await columnExists(tableName, columnName);
  if (!exists) {
    await db.query(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definition}`);
  }
}

async function addIndexIfMissing(tableName, indexName, sql) {
  const exists = await indexExists(tableName, indexName);
  if (!exists) {
    await db.query(sql);
  }
}

async function runMigrations() {
  // 1. Safe alterations on existing users table
  await addColumnIfMissing("users", "phone", "VARCHAR(20) NULL AFTER email");
  await addColumnIfMissing(
    "users",
    "status",
    "ENUM('active','suspended') NOT NULL DEFAULT 'active' AFTER role"
  );
  await addColumnIfMissing(
    "users",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );

  // 2. Customers table
  await db.query(`
    CREATE TABLE IF NOT EXISTS customers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL UNIQUE,
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(20) NULL,
      email VARCHAR(120) NOT NULL,
      city VARCHAR(100) NULL,
      state VARCHAR(100) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await addColumnIfMissing("users", "registration_ip", "VARCHAR(64) NULL");

  // 3. Safe alterations on existing sellers table
  await addColumnIfMissing("sellers", "phone", "VARCHAR(20) NULL");
  await addColumnIfMissing("sellers", "city", "VARCHAR(100) NULL");
  await addColumnIfMissing("sellers", "state", "VARCHAR(100) NULL");
  await addColumnIfMissing("sellers", "craft_specialty", "VARCHAR(120) NULL");
  await addColumnIfMissing("sellers", "business_experience", "VARCHAR(120) NULL");
  await addColumnIfMissing(
    "sellers",
    "approval_status",
    "ENUM('pending','under_review','approved','rejected','suspended') NOT NULL DEFAULT 'pending'"
  );
  await db.query(
    "ALTER TABLE sellers MODIFY COLUMN approval_status ENUM('pending','under_review','approved','rejected','suspended') NOT NULL DEFAULT 'pending'"
  );
  await addColumnIfMissing("sellers", "rejection_reason", "TEXT NULL");
  await addColumnIfMissing("sellers", "admin_notes", "TEXT NULL");
  await addColumnIfMissing("sellers", "eligibility_confirmed", "TINYINT(1) NOT NULL DEFAULT 0");
  await addColumnIfMissing("sellers", "verification_photo_path", "VARCHAR(512) NULL");
  await addColumnIfMissing("sellers", "verification_status", "ENUM('pending','submitted','under_review','approved','rejected') NOT NULL DEFAULT 'pending'");
  await addColumnIfMissing("sellers", "verification_submitted_at", "TIMESTAMP NULL");
  await addColumnIfMissing("sellers", "verification_reviewed_at", "TIMESTAMP NULL");
  await addColumnIfMissing("sellers", "verification_review_reason", "TEXT NULL");
  await addColumnIfMissing("sellers", "business_description", "TEXT NULL");
  await addColumnIfMissing(
    "sellers",
    "created_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
  );
  await addColumnIfMissing(
    "sellers",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );

  // 4. Seller profiles table
  await db.query(`
    CREATE TABLE IF NOT EXISTS seller_profiles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL UNIQUE,
      brand_name VARCHAR(150) NOT NULL,
      tagline VARCHAR(220) NULL,
      bio TEXT NULL,
      location VARCHAR(150) NULL,
      craft_category VARCHAR(120) NULL,
      business_experience VARCHAR(120) NULL,
      verified TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_seller_profiles_user FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await addColumnIfMissing("seller_profiles", "business_experience", "VARCHAR(120) NULL");
  await addColumnIfMissing(
    "seller_profiles",
    "verification_status",
    "ENUM('pending','under_review','approved','rejected','suspended') NOT NULL DEFAULT 'approved'"
  );

  // 5. Safe alterations on existing categories table
  await addColumnIfMissing("categories", "parent_category", "VARCHAR(80) NULL AFTER category_name");
  await addColumnIfMissing("categories", "slug", "VARCHAR(120) NULL");
  await addColumnIfMissing("categories", "description", "TEXT NULL");
  await addColumnIfMissing("categories", "image", "VARCHAR(255) NULL");
  await addColumnIfMissing("categories", "display_order", "INT NOT NULL DEFAULT 0");
  await addColumnIfMissing(
    "categories",
    "created_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
  );
  await addColumnIfMissing(
    "categories",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );
  await addIndexIfMissing(
    "categories",
    "uniq_category_slug",
    "ALTER TABLE categories ADD UNIQUE INDEX uniq_category_slug (slug)"
  );

  // 6. Safe alterations on existing products table
  await db.query("ALTER TABLE products MODIFY COLUMN image TEXT NULL");
  await addColumnIfMissing("products", "category_id", "INT NULL AFTER category");
  await addColumnIfMissing("products", "parent_category", "VARCHAR(80) NULL AFTER category");
  await addColumnIfMissing("products", "slug", "VARCHAR(180) NULL AFTER product_name");
  await addColumnIfMissing("products", "is_featured", "TINYINT(1) NOT NULL DEFAULT 0");
  await addColumnIfMissing("products", "is_best_seller", "TINYINT(1) NOT NULL DEFAULT 0");
  await addColumnIfMissing("products", "is_new_arrival", "TINYINT(1) NOT NULL DEFAULT 1");
  await addColumnIfMissing("products", "is_trending", "TINYINT(1) NOT NULL DEFAULT 0");
  await addColumnIfMissing(
    "products",
    "status",
    "ENUM('active','inactive') NOT NULL DEFAULT 'active'"
  );
  await addColumnIfMissing(
    "products",
    "created_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
  );
  await addColumnIfMissing(
    "products",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );
  await addIndexIfMissing(
    "products",
    "idx_products_category",
    "ALTER TABLE products ADD INDEX idx_products_category (category)"
  );
  await addIndexIfMissing(
    "products",
    "idx_products_status",
    "ALTER TABLE products ADD INDEX idx_products_status (status)"
  );

  // 7. Product images table
  await db.query(`
    CREATE TABLE IF NOT EXISTS product_images (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL,
      image_url VARCHAR(255) NOT NULL,
      alt_text VARCHAR(255) NULL,
      sort_order INT NOT NULL DEFAULT 0,
      is_primary TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_product_images_product (product_id),
      CONSTRAINT fk_product_images_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 8. Cart & cart_items enhancements
  await addColumnIfMissing(
    "cart",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );
  await addColumnIfMissing(
    "cart_items",
    "created_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
  );
  await addColumnIfMissing(
    "cart_items",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );
  await addIndexIfMissing(
    "cart_items",
    "uniq_cart_product",
    "ALTER TABLE cart_items ADD UNIQUE INDEX uniq_cart_product (cart_id, product_id)"
  );

  // 9. Wishlists enhancements + wishlist alias view
  await addColumnIfMissing(
    "wishlists",
    "created_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
  );
  await addIndexIfMissing(
    "wishlists",
    "uniq_wishlist_buyer_product",
    "ALTER TABLE wishlists ADD UNIQUE INDEX uniq_wishlist_buyer_product (buyer_id, product_id)"
  );
  await db.query("CREATE OR REPLACE VIEW wishlist AS SELECT * FROM wishlists");

  // 10. Addresses table
  await db.query(`
    CREATE TABLE IF NOT EXISTS addresses (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      full_name VARCHAR(120) NOT NULL,
      phone VARCHAR(20) NOT NULL,
      email VARCHAR(120) NULL,
      address_line VARCHAR(255) NOT NULL,
      city VARCHAR(100) NOT NULL,
      state VARCHAR(100) NOT NULL,
      pin_code VARCHAR(15) NOT NULL,
      is_default TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_addresses_user (user_id),
      CONSTRAINT fk_addresses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 11. Orders & order_items enhancements
  await addColumnIfMissing("orders", "order_number", "VARCHAR(40) NULL AFTER id");
  await addColumnIfMissing("orders", "subtotal", "DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER buyer_id");
  await addColumnIfMissing(
    "orders",
    "delivery_charge",
    "DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER subtotal"
  );
  await addColumnIfMissing(
    "orders",
    "payment_method",
    "VARCHAR(40) NOT NULL DEFAULT 'Demo Checkout' AFTER status"
  );
  await addColumnIfMissing(
    "orders",
    "payment_status",
    "VARCHAR(40) NOT NULL DEFAULT 'Demo Order (Unpaid)' AFTER payment_method"
  );
  await addColumnIfMissing("orders", "customer_name", "VARCHAR(120) NULL");
  await addColumnIfMissing("orders", "customer_phone", "VARCHAR(20) NULL");
  await addColumnIfMissing("orders", "customer_email", "VARCHAR(120) NULL");
  await addColumnIfMissing("orders", "delivery_address", "TEXT NULL");
  await addColumnIfMissing("orders", "city", "VARCHAR(100) NULL");
  await addColumnIfMissing("orders", "state", "VARCHAR(100) NULL");
  await addColumnIfMissing("orders", "pin_code", "VARCHAR(15) NULL");
  await addColumnIfMissing("orders", "notes", "TEXT NULL");
  await addColumnIfMissing(
    "orders",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );
  await addIndexIfMissing(
    "orders",
    "uniq_order_number",
    "ALTER TABLE orders ADD UNIQUE INDEX uniq_order_number (order_number)"
  );

  await addColumnIfMissing("order_items", "seller_id", "INT NULL AFTER product_id");
  await addColumnIfMissing("order_items", "product_name", "VARCHAR(150) NULL AFTER seller_id");
  await addColumnIfMissing(
    "order_items",
    "item_status",
    "VARCHAR(40) NOT NULL DEFAULT 'Pending'"
  );
  await addColumnIfMissing(
    "order_items",
    "created_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP"
  );

  // 12. Reviews enhancements
  await addColumnIfMissing(
    "reviews",
    "updated_at",
    "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
  );

  // 13. Newsletter & Browsing events
  await db.query(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(140) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS browsing_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      session_id VARCHAR(80) NULL,
      product_id INT NOT NULL,
      event_type ENUM('view','cart','wishlist','purchase') NOT NULL DEFAULT 'view',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_browsing_user (user_id),
      INDEX idx_browsing_product (product_id),
      CONSTRAINT fk_browsing_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 14. Seller Verification & Fraud Detection tables
  await db.query(`
    CREATE TABLE IF NOT EXISTS seller_verifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL UNIQUE,
      email_verified TINYINT(1) NOT NULL DEFAULT 0,
      email_verified_at TIMESTAMP NULL,
      email_otp_hash VARCHAR(255) NULL,
      email_otp_expires_at DATETIME NULL,
      email_otp_attempts INT NOT NULL DEFAULT 0,
      email_otp_sent_count INT NOT NULL DEFAULT 0,
      mobile_verified TINYINT(1) NOT NULL DEFAULT 0,
      mobile_verified_at TIMESTAMP NULL,
      mobile_otp_hash VARCHAR(255) NULL,
      mobile_otp_expires_at DATETIME NULL,
      mobile_otp_attempts INT NOT NULL DEFAULT 0,
      mobile_otp_sent_count INT NOT NULL DEFAULT 0,
      profile_submitted TINYINT(1) NOT NULL DEFAULT 0,
      profile_submitted_at TIMESTAMP NULL,
      liveness_status ENUM('not_configured','pending_manual_review','submitted','verified','failed') NOT NULL DEFAULT 'not_configured',
      liveness_provider VARCHAR(80) NULL,
      liveness_reference VARCHAR(120) NULL,
      liveness_notes TEXT NULL,
      application_submitted TINYINT(1) NOT NULL DEFAULT 0,
      application_submitted_at TIMESTAMP NULL,
      verification_status ENUM('pending','under_review','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
      rejection_reason TEXT NULL,
      requested_info_note TEXT NULL,
      reviewed_by INT NULL,
      reviewed_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_sv_status (verification_status),
      CONSTRAINT fk_sv_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS seller_verification_media (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL,
      media_type ENUM('liveness_selfie','studio_photo') NOT NULL DEFAULT 'liveness_selfie',
      file_path VARCHAR(255) NOT NULL,
      file_hash VARCHAR(64) NOT NULL,
      mime_type VARCHAR(60) NOT NULL,
      provider_status VARCHAR(60) NOT NULL DEFAULT 'pending_manual_review',
      capture_source ENUM('live_camera') NOT NULL DEFAULT 'live_camera',
      liveness_challenge VARCHAR(160) NULL,
      retain_until DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_svm_seller (seller_id),
      INDEX idx_svm_hash (file_hash),
      CONSTRAINT fk_svm_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await addColumnIfMissing(
    "seller_verification_media",
    "capture_source",
    "ENUM('live_camera') NOT NULL DEFAULT 'live_camera'"
  );
  await addColumnIfMissing("seller_verification_media", "liveness_challenge", "VARCHAR(160) NULL");
  await addColumnIfMissing("seller_verification_media", "retain_until", "DATETIME NULL");

  await db.query(`
    CREATE TABLE IF NOT EXISTS seller_risk_assessments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL UNIQUE,
      risk_score INT NOT NULL DEFAULT 0,
      risk_level ENUM('low','medium','high') NOT NULL DEFAULT 'low',
      signals_json TEXT NOT NULL,
      requires_manual_review TINYINT(1) NOT NULL DEFAULT 0,
      evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sra_level (risk_level),
      CONSTRAINT fk_sra_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS seller_verification_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL,
      actor_id INT NULL,
      actor_role VARCHAR(30) NOT NULL DEFAULT 'system',
      action VARCHAR(80) NOT NULL,
      previous_status VARCHAR(40) NULL,
      new_status VARCHAR(40) NULL,
      details TEXT NULL,
      ip_address VARCHAR(64) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_svl_seller (seller_id),
      INDEX idx_svl_created (created_at),
      CONSTRAINT fk_svl_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  // 15. AI Business Mentor, Growth Planner, Photo Studio & Visual Embeddings tables
  await db.query(`
    CREATE TABLE IF NOT EXISTS mentor_conversations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      session_id VARCHAR(80) NULL,
      language ENUM('en','kn','hi') NOT NULL DEFAULT 'en',
      role ENUM('user','assistant') NOT NULL,
      message TEXT NOT NULL,
      topic VARCHAR(120) NULL,
      engine_mode VARCHAR(60) NOT NULL DEFAULT 'rule_based_mentor',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_mc_user (user_id),
      INDEX idx_mc_session (session_id),
      CONSTRAINT fk_mc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS mentor_learning_progress (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      module_id INT NOT NULL,
      module_slug VARCHAR(100) NOT NULL,
      level ENUM('beginner','intermediate','advanced') NOT NULL DEFAULT 'beginner',
      completed TINYINT(1) NOT NULL DEFAULT 0,
      quiz_score INT NOT NULL DEFAULT 0,
      exercise_notes TEXT NULL,
      completed_at TIMESTAMP NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE INDEX uniq_mlp_user_module (user_id, module_id),
      CONSTRAINT fk_mlp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS business_goals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL,
      goal_type VARCHAR(60) NOT NULL,
      title VARCHAR(180) NOT NULL,
      target_value DECIMAL(12,2) NOT NULL DEFAULT 0,
      current_value DECIMAL(12,2) NOT NULL DEFAULT 0,
      target_date DATE NULL,
      status ENUM('active','completed','paused') NOT NULL DEFAULT 'active',
      action_plan_json TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_bg_seller (seller_id),
      CONSTRAINT fk_bg_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS business_growth_reports (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL,
      report_json LONGTEXT NOT NULL,
      recommendations_json TEXT NOT NULL,
      is_preliminary TINYINT(1) NOT NULL DEFAULT 0,
      generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_bgr_seller (seller_id),
      CONSTRAINT fk_bgr_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS product_image_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      seller_id INT NOT NULL,
      product_id INT NULL,
      original_path VARCHAR(255) NOT NULL,
      enhanced_path VARCHAR(255) NOT NULL,
      background_style VARCHAR(80) NOT NULL,
      engine_mode VARCHAR(60) NOT NULL DEFAULT 'opencv_studio_fallback',
      saved_to_product TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_pih_seller (seller_id),
      CONSTRAINT fk_pih_seller FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS product_embeddings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      product_id INT NOT NULL UNIQUE,
      image_path VARCHAR(255) NOT NULL,
      embedding_json LONGTEXT NOT NULL,
      dominant_color VARCHAR(60) NULL,
      category VARCHAR(100) NULL,
      model_name VARCHAR(80) NOT NULL DEFAULT 'cv_color_hog_v1',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_pe_category (category),
      CONSTRAINT fk_pe_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL,
      module_name VARCHAR(80) NOT NULL,
      action VARCHAR(80) NOT NULL,
      language VARCHAR(20) NOT NULL DEFAULT 'en',
      engine_mode VARCHAR(60) NOT NULL,
      latency_ms INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_aul_module (module_name),
      INDEX idx_aul_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS user_language_preferences (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NULL UNIQUE,
      session_id VARCHAR(80) NULL UNIQUE,
      language ENUM('en','kn','hi') NOT NULL DEFAULT 'en',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_ulp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await seedInitialData();

  // Backfill verification records for existing approved sellers without overwriting any pending sellers
  await db.query(`
    INSERT IGNORE INTO seller_verifications
      (seller_id, email_verified, email_verified_at, mobile_verified, mobile_verified_at, profile_submitted, profile_submitted_at, liveness_status, application_submitted, application_submitted_at, verification_status, reviewed_at)
    SELECT s.user_id, 1, NOW(), 1, NOW(), 1, NOW(), 'not_configured', 1, NOW(), s.approval_status, NOW()
    FROM sellers s
  `);
  await db.query(`
    INSERT IGNORE INTO seller_risk_assessments
      (seller_id, risk_score, risk_level, signals_json, requires_manual_review)
    SELECT s.user_id, 0, 'low', ?, 0
    FROM sellers s
  `, [JSON.stringify([{ code: "seeded_verified_studio", severity: "low", message: "Existing verified marketplace studio." }])]);
}

async function seedInitialData() {
  // 1. Seed 10 curated categories (idempotent by slug) with 5 main parent groups
  const categorySeed = [
    {
      name: "Homemade Chocolates",
      parent: "Food",
      slug: "homemade-chocolates",
      description: "Small-batch bean-to-bar chocolates, barks, and truffles crafted in home kitchens.",
      image: "/images/chocolate-3.jpg",
      order: 1,
    },
    {
      name: "Homemade Sweets",
      parent: "Food",
      slug: "homemade-sweets",
      description: "Traditional festive mithai made with pure ghee, saffron, and hand-roasted nuts.",
      image: "/images/sweets-1.jpg",
      order: 2,
    },
    {
      name: "Pickles & Snacks",
      parent: "Food",
      slug: "pickles-snacks",
      description: "Sun-cured heirloom pickles and crisp small-batch millet savouries.",
      image: "/images/pickles-1.jpg",
      order: 3,
    },
    {
      name: "Handmade Soaps",
      parent: "Beauty",
      slug: "handmade-soaps",
      description: "Cold-process botanical bars infused with sandalwood, oat milk, and cold-pressed oils.",
      image: "/images/soap-1.jpg",
      order: 4,
    },
    {
      name: "Skincare Products",
      parent: "Beauty",
      slug: "skincare-products",
      description: "Ayurvedic apothecary elixirs, kumkumadi oils, and floral clay masks.",
      image: "/images/skincare-1.jpg",
      order: 5,
    },
    {
      name: "Handmade Handbags",
      parent: "Fashion",
      slug: "handmade-handbags",
      description: "Loom-woven cotton canvas and vegetable-tanned leather everyday totes.",
      image: "/images/handbag-1.jpg",
      order: 6,
    },
    {
      name: "Traditional Bags",
      parent: "Fashion",
      slug: "traditional-bags",
      description: "Embroidered Kutch silk potlis, mirrorwork clutches, and heirloom slings.",
      image: "/images/traditional-bag-1.jpg",
      order: 7,
    },
    {
      name: "Jewellery",
      parent: "Jewellery",
      slug: "jewellery",
      description: "Hand-finished brass filigree, kundan settings, and freshwater pearl heirlooms.",
      image: "/images/jewellery-1.jpg",
      order: 8,
    },
    {
      name: "Handmade Crafts",
      parent: "Home Decor",
      slug: "handmade-crafts",
      description: "Terracotta pottery, Warli folk painting, and regional Indian craftwork.",
      image: "/images/craft-1.jpg",
      order: 9,
    },
    {
      name: "Home Decor",
      parent: "Home Decor",
      slug: "home-decor",
      description: "Hand-beaten brass urlis, woven cane trays, and serene artisanal accents.",
      image: "/images/decor-1.jpg",
      order: 10,
    },
  ];

  for (const cat of categorySeed) {
    await db.query(
      `INSERT INTO categories (category_name, parent_category, slug, description, image, display_order)
       SELECT ?, ?, ?, ?, ?, ?
       FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM categories WHERE slug = ? OR category_name = ?)`,
      [cat.name, cat.parent, cat.slug, cat.description, cat.image, cat.order, cat.slug, cat.name]
    );
    await db.query(
      `UPDATE categories SET parent_category = ? WHERE (slug = ? OR category_name = ?) AND (parent_category IS NULL OR parent_category = '')`,
      [cat.parent, cat.slug, cat.name]
    );
  }

  // Ensure existing products also carry parent_category from categories
  await db.query(`
    UPDATE products p
    JOIN categories c ON (p.category_id = c.id OR LOWER(p.category) = LOWER(c.category_name))
    SET p.parent_category = c.parent_category
    WHERE p.parent_category IS NULL OR p.parent_category = ''
  `);

  // 2. Ensure admin user & extra artisan seller exist without touching existing users
  const [adminRows] = await db.query("SELECT id FROM users WHERE email = ?", ["admin@shetrade.in"]);
  if (adminRows.length === 0) {
    const adminHash = await bcrypt.hash("Admin@123", 10);
    await db.query(
      "INSERT INTO users (name, email, phone, password, role, status) VALUES (?, ?, ?, ?, 'admin', 'active')",
      ["Meera Deshmukh (Admin)", "admin@shetrade.in", "9820011223", adminHash]
    );
  }

  const [kavyaRows] = await db.query("SELECT id FROM users WHERE email = ?", ["kavya@shetrade.in"]);
  let kavyaId;
  if (kavyaRows.length === 0) {
    const sellerHash = await bcrypt.hash("Seller@123", 10);
    const [res] = await db.query(
      "INSERT INTO users (name, email, phone, password, role, status) VALUES (?, ?, ?, ?, 'seller', 'active')",
      ["Kavya Sharma", "kavya@shetrade.in", "9811223344", sellerHash]
    );
    kavyaId = res.insertId;
  } else {
    kavyaId = kavyaRows[0].id;
  }

  // Ensure existing buyer (id=1) has customer profile
  const [existingUsers] = await db.query("SELECT id, name, email, role FROM users");
  for (const u of existingUsers) {
    if (u.role === "buyer") {
      await db.query(
        `INSERT IGNORE INTO customers (user_id, full_name, email, city, state)
         VALUES (?, ?, ?, 'Pune', 'Maharashtra')`,
        [u.id, u.name, u.email]
      );
    } else if (u.role === "seller") {
      const isSecond = u.id === kavyaId;
      await db.query(
        `INSERT IGNORE INTO sellers (user_id, business_name, business_description, business_address, city, state, craft_specialty, approval_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'approved')`,
        [
          u.id,
          isSecond ? "Kavya Loom & Craft Studio" : "Ananya's Artisan Collective",
          isSecond
            ? "Handwoven textiles, Kutch embroidered potlis, and heirloom brassware crafted by rural women artisans."
            : "Small-batch homemade chocolates, traditional sweets, botanical soaps, and heritage crafts made in Pune.",
          isSecond ? "14 Johari Bazaar Lane, Jaipur" : "22 Lane 6, Koregaon Park, Pune",
          isSecond ? "Jaipur" : "Pune",
          isSecond ? "Rajasthan" : "Maharashtra",
          isSecond ? "Textiles, Bags & Jewellery" : "Artisanal Food & Botanicals",
        ]
      );
      await db.query(
        `INSERT IGNORE INTO seller_profiles (seller_id, brand_name, tagline, bio, location, craft_category, verified)
         VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [
          u.id,
          isSecond ? "Kavya Loom & Craft Studio" : "Ananya's Artisan Collective",
          isSecond ? "Heirloom weaves & hand-embroidered accessories" : "Small-batch kitchens & natural botanicals",
          isSecond
            ? "Founded by Kavya Sharma in Jaipur, partnering with 18 women embroidery and metalwork artisans."
            : "Founded by Ananya Kulkarni, crafting preservative-free confections and cold-process soaps in small lots.",
          isSecond ? "Jaipur, Rajasthan" : "Pune, Maharashtra",
          isSecond ? "Handbags & Jewellery" : "Gourmet & Skincare",
        ]
      );
    }
  }

  // 3. Safely replace any external Unsplash URLs in existing 6 products with local /images/ paths
  const localUpgradeMap = {
    1: {
      category: "Homemade Chocolates",
      slug: "homemade-chocolates",
      description:
        "Small-batch artisanal dark chocolates crafted with roasted almonds, crushed pistachios, and fragrant rose petals.",
      images: [
        "/images/chocolate-3.jpg",
        "/images/chocolate-4.jpg",
        "/images/chocolate-5.jpg",
        "/images/chocolate-6.jpg",
        "/images/chocolate-2.jpg",
      ],
      featured: 1,
      best_seller: 1,
    },
    2: {
      category: "Homemade Chocolates",
      slug: "handmade-hazelnut-truffles",
      product_name: "Handmade Hazelnut Truffles",
      description:
        "Velvety dark cocoa and roasted hazelnut ganache truffles dusted in single-origin cocoa and crushed pistachio.",
      images: [
        "/images/truffles-1.jpg",
        "/images/truffles-2.jpg",
        "/images/truffles-3.jpg",
        "/images/truffles-4.jpg",
      ],
      featured: 1,
      best_seller: 1,
    },
    3: {
      category: "Jewellery",
      slug: "handmade-kundan-pearl-jewellery",
      product_name: "Antique Pearl & Brass Choker Set",
      description:
        "Hand-finished antique gold-plated brass filigree choker necklace with freshwater pearl drops and matching studs.",
      images: [
        "/images/jewellery-1.jpg",
        "/images/jewellery-2.jpg",
        "/images/jewellery-3.jpg",
        "/images/jewellery-4.jpg",
      ],
      featured: 1,
      best_seller: 1,
    },
    4: {
      category: "Handmade Handbags",
      slug: "handwoven-cotton-leather-tote",
      product_name: "Handwoven Cotton & Tan Tote",
      description:
        "Structured everyday tote crafted from handloom raw cotton canvas with vegetable-tanned leather straps and brass buckles.",
      images: [
        "/images/handbag-1.jpg",
        "/images/handbag-2.jpg",
        "/images/handbag-3.jpg",
        "/images/handbag-4.jpg",
      ],
      featured: 1,
      best_seller: 0,
    },
    5: {
      category: "Home Decor",
      slug: "brass-lotus-urli-cane-tray",
      product_name: "Hammered Brass Lotus Urli & Tray",
      description:
        "Hand-beaten brass lotus petal urli bowl paired with a woven natural cane tray for serene entryway or dining styling.",
      images: [
        "/images/decor-1.jpg",
        "/images/decor-2.jpg",
        "/images/decor-3.jpg",
        "/images/decor-4.jpg",
      ],
      featured: 1,
      best_seller: 1,
    },
    6: {
      category: "Handmade Soaps",
      slug: "sandalwood-oat-botanical-soap",
      product_name: "Sandalwood & Oat Botanical Soap",
      description:
        "Cold-processed bathing bars blended with Mysore sandalwood, colloidal oats, and raw turmeric on a carved teak dish.",
      images: [
        "/images/soap-1.jpg",
        "/images/soap-2.jpg",
        "/images/soap-3.jpg",
        "/images/soap-4.jpg",
      ],
      featured: 0,
      best_seller: 1,
    },
  };

  const [existingProducts] = await db.query("SELECT id, image, category FROM products");
  for (const prod of existingProducts) {
    const upgrade = localUpgradeMap[prod.id];
    if (upgrade && (!prod.image || prod.image.includes("unsplash.com"))) {
      await db.query(
        `UPDATE products
         SET product_name = COALESCE(?, product_name),
             description = ?,
             category = ?,
             slug = ?,
             image = ?,
             is_featured = ?,
             is_best_seller = ?
         WHERE id = ?`,
        [
          upgrade.product_name || null,
          upgrade.description,
          upgrade.category,
          upgrade.slug,
          upgrade.images.join("|"),
          upgrade.featured,
          upgrade.best_seller,
          prod.id,
        ]
      );
    }
  }

  // 4. Add 5 additional authentic handmade products across the remaining categories if not present
  const [sellerRows] = await db.query("SELECT id FROM users WHERE role = 'seller' ORDER BY id ASC LIMIT 1");
  const defaultSellerId = sellerRows[0]?.id || 2;
  const secondSellerId = kavyaId || defaultSellerId;

  const extraProducts = [
    {
      seller_id: defaultSellerId,
      product_name: "Saffron Kaju Katli & Besan Laddoo Box",
      slug: "saffron-kaju-katli-besan-laddoo-box",
      description:
        "Festive brass-trimmed keepsake box filled with handcrafted Kashmir saffron kaju katli and slow-roasted ghee besan laddoos.",
      price: 480,
      stock: 18,
      category: "Homemade Sweets",
      images: [
        "/images/sweets-1.jpg",
        "/images/sweets-2.jpg",
        "/images/sweets-3.jpg",
        "/images/sweets-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
    },
    {
      seller_id: defaultSellerId,
      product_name: "Heirloom Mango Pickle & Millet Chakli",
      slug: "heirloom-mango-pickle-millet-chakli",
      description:
        "Sun-matured raw mango pickle cured in cold-pressed mustard oil with heirloom spices, paired with crisp roasted millet chakli.",
      price: 320,
      stock: 22,
      category: "Pickles & Snacks",
      images: [
        "/images/pickles-1.jpg",
        "/images/pickles-2.jpg",
        "/images/pickles-3.jpg",
        "/images/pickles-4.jpg",
      ],
      is_featured: 0,
      is_best_seller: 1,
      is_new_arrival: 1,
    },
    {
      seller_id: defaultSellerId,
      product_name: "Kumkumadi Facial Oil & Rose Clay Duo",
      slug: "kumkumadi-facial-oil-rose-clay-duo",
      description:
        "Small-batch Ayurvedic saffron Kumkumadi radiance oil paired with a gentle Damask rose and kaolin clay detoxifying mask.",
      price: 590,
      stock: 14,
      category: "Skincare Products",
      images: [
        "/images/skincare-1.jpg",
        "/images/skincare-2.jpg",
        "/images/skincare-3.jpg",
        "/images/skincare-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 0,
      is_new_arrival: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Kutch Zardozi Silk Potli Bag",
      slug: "kutch-zardozi-silk-potli-bag",
      description:
        "Muted rose raw silk potli intricately hand-embroidered with antique gold zardozi motifs, mirrorwork, and pearl drawstring tassels.",
      price: 780,
      stock: 9,
      category: "Traditional Bags",
      images: [
        "/images/traditional-bag-1.jpg",
        "/images/traditional-bag-2.jpg",
        "/images/traditional-bag-3.jpg",
        "/images/traditional-bag-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Warli Hand-Painted Terracotta Vase",
      slug: "warli-hand-painted-terracotta-vase",
      description:
        "Wheel-thrown terracotta vessel finished with a brushed brass neck ring and authentic white Warli tribal folklore brushwork.",
      price: 620,
      stock: 11,
      category: "Handmade Crafts",
      images: [
        "/images/craft-1.jpg",
        "/images/craft-2.jpg",
        "/images/craft-3.jpg",
        "/images/craft-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 0,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: defaultSellerId,
      product_name: "Roasted Foxnut Makhana & Spiced Millet Puffs",
      slug: "roasted-makhana-spiced-millet-puffs",
      description:
        "Slow-roasted Bihar phool makhana and heritage millet puffs tossed with black pepper, roasted cumin, and cold-pressed ghee in airtight glass jars.",
      price: 295,
      stock: 26,
      category: "Pickles & Snacks",
      parent_category: "Food",
      images: [
        "/images/snacks-1.jpg",
        "/images/snacks-2.jpg",
        "/images/snacks-3.jpg",
        "/images/snacks-4.jpg",
      ],
      is_featured: 0,
      is_best_seller: 1,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: defaultSellerId,
      product_name: "Hibiscus & Bhringraj Herbal Hair Oil",
      slug: "hibiscus-bhringraj-herbal-hair-oil",
      description:
        "Slow-infused cold-pressed coconut and sesame hair elixir steeped with sun-dried red hibiscus, bhringraj leaves, curry leaf, and amla.",
      price: 440,
      stock: 20,
      category: "Skincare Products",
      parent_category: "Beauty",
      images: [
        "/images/hair-oil-1.jpg",
        "/images/hair-oil-2.jpg",
        "/images/hair-oil-3.jpg",
        "/images/hair-oil-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: defaultSellerId,
      product_name: "Rose Clay Soap & Botanical Mist Gift Box",
      slug: "rose-clay-soap-botanical-mist-gift-box",
      description:
        "Curated apothecary gift box featuring Kannauj rose hydrosol face mist, pink kaolin soap bars, shea lip balm, and linen wrap.",
      price: 690,
      stock: 15,
      category: "Handmade Soaps",
      parent_category: "Beauty",
      images: [
        "/images/beauty-gift-1.jpg",
        "/images/beauty-gift-2.jpg",
        "/images/beauty-gift-3.jpg",
        "/images/beauty-gift-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 0,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Indigo Block-Print Quilted Crossbody Bag",
      slug: "indigo-block-print-quilted-crossbody-bag",
      description:
        "Natural indigo Bagru hand-block-printed quilted cotton sling bag finished with vegetable-tanned leather strap and solid brass buckles.",
      price: 890,
      stock: 12,
      category: "Handmade Handbags",
      parent_category: "Fashion",
      images: [
        "/images/crossbody-1.jpg",
        "/images/crossbody-2.jpg",
        "/images/crossbody-3.jpg",
        "/images/crossbody-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Kantha Silk Hand-Embroidered Stole & Pouch",
      slug: "kantha-silk-embroidered-stole-pouch",
      description:
        "Dusty rose Tussar silk dupatta with delicate Bengali Kantha running-stitch floral motifs paired with a coordinated embroidered clutch pouch.",
      price: 1180,
      stock: 8,
      category: "Traditional Bags",
      parent_category: "Fashion",
      images: [
        "/images/stole-1.jpg",
        "/images/stole-2.jpg",
        "/images/stole-3.jpg",
        "/images/stole-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 0,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Oxidized Silver & Freshwater Pearl Jhumkas",
      slug: "oxidized-silver-freshwater-pearl-jhumkas",
      description:
        "Artisan-crafted antique silver-toned bell jhumka earrings finished with fine granulation work and lustrous freshwater pearl drops.",
      price: 540,
      stock: 19,
      category: "Jewellery",
      parent_category: "Jewellery",
      images: [
        "/images/jhumka-1.jpg",
        "/images/jhumka-2.jpg",
        "/images/jhumka-3.jpg",
        "/images/jhumka-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Hand-Painted Terracotta Statement Necklace Set",
      slug: "hand-painted-terracotta-statement-necklace-set",
      description:
        "Kiln-fired clay medallion necklace and matching stud earrings hand-painted in heirloom turquoise, vermilion, and ochre folk patterns.",
      price: 620,
      stock: 14,
      category: "Jewellery",
      parent_category: "Jewellery",
      images: [
        "/images/terracotta-neck-1.jpg",
        "/images/terracotta-neck-2.jpg",
        "/images/terracotta-neck-3.jpg",
        "/images/terracotta-neck-4.jpg",
      ],
      is_featured: 0,
      is_best_seller: 0,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Hammered Temple Brass & Meenakari Bangles",
      slug: "hammered-temple-brass-meenakari-bangles",
      description:
        "Hand-forged solid antique brass bangles featuring subtle hammered texture and traditional Jaipur meenakari peacock enamel detailing.",
      price: 750,
      stock: 13,
      category: "Jewellery",
      parent_category: "Jewellery",
      images: [
        "/images/bangles-1.jpg",
        "/images/bangles-2.jpg",
        "/images/bangles-3.jpg",
        "/images/bangles-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
      is_trending: 0,
    },
    {
      seller_id: defaultSellerId,
      product_name: "Botanical Beeswax Ceramic Scented Candles",
      slug: "botanical-beeswax-ceramic-scented-candles",
      description:
        "Small-batch pure beeswax and soy blend candles poured into studio stoneware tumblers, embedded with pressed jasmine and cardamom.",
      price: 490,
      stock: 17,
      category: "Home Decor",
      parent_category: "Home Decor",
      images: [
        "/images/candles-1.jpg",
        "/images/candles-2.jpg",
        "/images/candles-3.jpg",
        "/images/candles-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
      is_trending: 1,
    },
    {
      seller_id: secondSellerId,
      product_name: "Unbleached Macrame & Brass Bell Wall Hanging",
      slug: "unbleached-macrame-brass-bell-wall-hanging",
      description:
        "Hand-knotted organic cotton cord tapestry suspended from natural driftwood and accented with artisanal Kutch copper-brass bells.",
      price: 840,
      stock: 10,
      category: "Handmade Crafts",
      parent_category: "Home Decor",
      images: [
        "/images/macrame-1.jpg",
        "/images/macrame-2.jpg",
        "/images/macrame-3.jpg",
        "/images/macrame-4.jpg",
      ],
      is_featured: 1,
      is_best_seller: 0,
      is_new_arrival: 1,
      is_trending: 1,
    },
  ];

  for (const item of extraProducts) {
    const [exists] = await db.query(
      "SELECT id FROM products WHERE slug = ? OR product_name = ?",
      [item.slug, item.product_name]
    );
    if (exists.length === 0) {
      await db.query(
        `INSERT INTO products
         (seller_id, product_name, slug, description, price, stock, category, parent_category, image, is_featured, is_best_seller, is_new_arrival, is_trending, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
        [
          item.seller_id,
          item.product_name,
          item.slug,
          item.description,
          item.price,
          item.stock,
          item.category,
          item.parent_category || null,
          item.images.join("|"),
          item.is_featured,
          item.is_best_seller,
          item.is_new_arrival,
          item.is_trending ? 1 : 0,
        ]
      );
    }
  }

  // Ensure parent_category and trending highlights are populated cleanly
  await db.query(`
    UPDATE products p
    JOIN categories c ON (p.category_id = c.id OR LOWER(p.category) = LOWER(c.category_name))
    SET p.parent_category = c.parent_category
    WHERE p.parent_category IS NULL OR p.parent_category = ''
  `);
  await db.query(
    "UPDATE products SET is_trending = 1 WHERE id IN (1, 3, 5, 7, 9, 10) AND is_trending = 0"
  );

  // 5. Link category_id and synchronize product_images table for every product
  const [cats] = await db.query("SELECT id, category_name FROM categories");
  const catByName = new Map(cats.map((c) => [c.category_name.toLowerCase(), c.id]));

  const [allProducts] = await db.query("SELECT id, product_name, category, image FROM products");
  for (const p of allProducts) {
    const catId = catByName.get((p.category || "").toLowerCase()) || null;
    if (catId) {
      await db.query("UPDATE products SET category_id = ? WHERE id = ? AND category_id IS NULL", [
        catId,
        p.id,
      ]);
    }

    const [existingImgs] = await db.query(
      "SELECT COUNT(*) AS cnt FROM product_images WHERE product_id = ?",
      [p.id]
    );
    if (existingImgs[0].cnt === 0 && p.image) {
      const urls = p.image
        .split("|")
        .map((s) => s.trim())
        .filter((s) => s && !s.includes("unsplash.com"));
      for (let i = 0; i < urls.length; i++) {
        await db.query(
          `INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary)
           VALUES (?, ?, ?, ?, ?)`,
          [p.id, urls[i], `${p.product_name} view ${i + 1}`, i, i === 0 ? 1 : 0]
        );
      }
    }
  }
}

module.exports = { runMigrations };

const db = require("../config/db");

async function getOverview(req, res) {
  try {
    const [[custCount]] = await db.query(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'buyer'"
    );
    const [[sellerCount]] = await db.query(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'seller'"
    );
    const [[productCount]] = await db.query("SELECT COUNT(*) AS count FROM products");
    const [[orderStats]] = await db.query(
      "SELECT COUNT(*) AS count, COALESCE(SUM(total_amount), 0) AS total_sales FROM orders WHERE status != 'Cancelled'"
    );

    const [salesByCategory] = await db.query(
      `SELECT COALESCE(p.category, 'Other') AS category,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.quantity * oi.price), 0) AS revenue
       FROM products p
       LEFT JOIN order_items oi ON oi.product_id = p.id
       GROUP BY p.category
       ORDER BY revenue DESC, units_sold DESC`
    );

    const [recentOrders] = await db.query(
      `SELECT id, order_number, customer_name, total_amount, status, created_at
       FROM orders
       ORDER BY created_at DESC, id DESC
       LIMIT 8`
    );

    res.json({
      success: true,
      overview: {
        totalCustomers: Number(custCount.count),
        totalSellers: Number(sellerCount.count),
        totalProducts: Number(productCount.count),
        totalOrders: Number(orderStats.count),
        totalSales: Number(orderStats.total_sales),
      },
      salesByCategory,
      recentOrders,
    });
  } catch (error) {
    console.error("Admin overview error:", error);
    res.status(500).json({ success: false, message: "Could not load admin overview." });
  }
}

async function listCustomers(req, res) {
  try {
    const [customers] = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at,
              c.city, c.state,
              (SELECT COUNT(*) FROM orders o WHERE o.buyer_id = u.id) AS order_count,
              (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.buyer_id = u.id) AS total_spent
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.id
       WHERE u.role = 'buyer'
       ORDER BY u.id DESC`
    );
    res.json({ success: true, customers });
  } catch (error) {
    console.error("Admin customers error:", error);
    res.status(500).json({ success: false, message: "Could not load customers." });
  }
}

async function listSellers(req, res) {
  try {
    const [sellers] = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.status AS user_status, u.created_at,
              s.business_name, s.city, s.state, s.craft_specialty,
              COALESCE(s.approval_status, 'approved') AS approval_status,
              (SELECT COUNT(*) FROM products p WHERE p.seller_id = u.id) AS product_count,
              (SELECT COALESCE(SUM(oi.quantity * oi.price), 0)
               FROM order_items oi
               JOIN products p ON p.id = oi.product_id
               WHERE COALESCE(oi.seller_id, p.seller_id) = u.id) AS total_revenue
       FROM users u
       LEFT JOIN sellers s ON s.user_id = u.id
       WHERE u.role = 'seller'
       ORDER BY u.id DESC`
    );
    res.json({ success: true, sellers });
  } catch (error) {
    console.error("Admin sellers error:", error);
    res.status(500).json({ success: false, message: "Could not load sellers." });
  }
}

async function updateSellerStatus(req, res) {
  const connection = await db.getConnection();
  try {
    const sellerUserId = Number(req.params.id);
    const { approval_status } = req.body;
    if (!["pending", "approved", "suspended"].includes(approval_status)) {
      return res.status(400).json({ success: false, message: "Invalid approval status." });
    }

    await connection.beginTransaction();
    await connection.query(
      `INSERT INTO sellers (user_id, business_name, approval_status)
       SELECT id, CONCAT(name, ' Studio'), ? FROM users WHERE id = ?
       ON DUPLICATE KEY UPDATE approval_status = VALUES(approval_status)`,
      [approval_status, sellerUserId]
    );

    const userStatus = approval_status === "suspended" ? "suspended" : "active";
    await connection.query("UPDATE users SET status = ? WHERE id = ?", [userStatus, sellerUserId]);

    await connection.commit();
    res.json({ success: true, message: `Seller account ${approval_status}.` });
  } catch (error) {
    await connection.rollback();
    console.error("Update seller status error:", error);
    res.status(500).json({ success: false, message: "Could not update seller status." });
  } finally {
    connection.release();
  }
}

async function updateUserStatus(req, res) {
  try {
    const userId = Number(req.params.id);
    const { status } = req.body;
    if (!["active", "suspended"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status." });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ success: false, message: "You cannot suspend yourself." });
    }
    await db.query("UPDATE users SET status = ? WHERE id = ?", [status, userId]);
    res.json({ success: true, message: `Account marked ${status}.` });
  } catch (error) {
    console.error("Update user status error:", error);
    res.status(500).json({ success: false, message: "Could not update account status." });
  }
}

async function listAllProducts(req, res) {
  try {
    const [products] = await db.query(
      `SELECT p.*, u.name AS seller_name, s.business_name
       FROM products p
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN sellers s ON s.user_id = p.seller_id
       ORDER BY p.id DESC`
    );
    res.json({ success: true, products });
  } catch (error) {
    console.error("Admin products error:", error);
    res.status(500).json({ success: false, message: "Could not load all products." });
  }
}

async function listAllOrders(req, res) {
  try {
    const [orders] = await db.query(
      `SELECT o.*, u.name AS account_name, u.email AS account_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.buyer_id
       ORDER BY o.created_at DESC, o.id DESC`
    );
    res.json({ success: true, orders });
  } catch (error) {
    console.error("Admin orders error:", error);
    res.status(500).json({ success: false, message: "Could not load orders." });
  }
}

async function updateOrderStatus(req, res) {
  try {
    const orderId = Number(req.params.id);
    const { status } = req.body;
    const allowed = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid order status." });
    }
    await db.query("UPDATE orders SET status = ? WHERE id = ?", [status, orderId]);
    await db.query("UPDATE order_items SET item_status = ? WHERE order_id = ?", [status, orderId]);
    res.json({ success: true, message: `Order #${orderId} updated to ${status}.` });
  } catch (error) {
    console.error("Admin order status error:", error);
    res.status(500).json({ success: false, message: "Could not update order." });
  }
}

module.exports = {
  getOverview,
  listCustomers,
  listSellers,
  updateSellerStatus,
  updateUserStatus,
  listAllProducts,
  listAllOrders,
  updateOrderStatus,
};

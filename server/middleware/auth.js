const jwt = require("jsonwebtoken");
const db = require("../config/db");

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please sign in.",
    });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [users] = await db.query(
      "SELECT id, name, email, phone, role, status FROM users WHERE id = ?",
      [decoded.id]
    );
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: "Account not found." });
    }
    const user = users[0];
    if (user.status === "suspended") {
      return res.status(403).json({
        success: false,
        message: "This account has been suspended. Please contact SheTrade support.",
      });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: "Session expired or invalid. Please sign in again.",
    });
  }
}

async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next();
  }
  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [users] = await db.query(
      "SELECT id, name, email, role, status FROM users WHERE id = ?",
      [decoded.id]
    );
    if (users.length > 0 && users[0].status !== "suspended") {
      req.user = users[0];
    }
  } catch (_) {
    // Ignore invalid optional token
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Login required." });
    }
    const effectiveRole = req.user.role === "buyer" ? "customer" : req.user.role;
    const allowed = roles.includes(req.user.role) || roles.includes(effectiveRole);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      });
    }
    next();
  };
}

async function requireApprovedSeller(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Login required." });
  }
  if (req.user.role === "admin") {
    return next();
  }
  if (req.user.role !== "seller") {
    return res.status(403).json({
      success: false,
      message: "Only approved seller accounts can perform this action.",
    });
  }
  const [rows] = await db.query(
    "SELECT approval_status FROM sellers WHERE user_id = ?",
    [req.user.id]
  );
  const status = rows[0]?.approval_status || "pending";
  if (status !== "approved") {
    return res.status(403).json({
      success: false,
      approval_status: status,
      message: `Your seller account status is "${status}". Only admin-approved sellers can list or manage products.`,
    });
  }
  next();
}

module.exports = { authenticate, optionalAuth, requireRole, requireApprovedSeller };

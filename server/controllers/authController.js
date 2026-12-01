const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const { evaluateSellerFraudRisk } = require("../utils/fraudDetector");

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || "").slice(0, 64);
}

async function register(req, res) {
  const connection = await db.getConnection();
  try {
    const {
      name,
      email,
      password,
      role = "buyer",
      phone = "",
      business_name = "",
      business_description = "",
      business_address = "",
      city = "",
      state = "",
      craft_specialty = "",
      product_category = "",
      business_experience = "",
      eligibility_confirmed = false,
    } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, and password are required.",
      });
    }

    const normalizedRole = role === "customer" ? "buyer" : role;
    if (!["buyer", "seller"].includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: "Registration is allowed only for customer or seller accounts.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long.",
      });
    }

    const cleanPhone = String(phone || "").replace(/\D/g, "");
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    const chosenCategory = (product_category || craft_specialty || "").trim();

    if (normalizedRole === "seller") {
      if (
        !business_name?.trim() ||
        !business_address?.trim() ||
        !business_description?.trim() ||
        !chosenCategory
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Business name, business address, business description, and product category are required for seller registration.",
        });
      }
    }

    const cleanEmail = email.trim().toLowerCase();
    const [existing] = await connection.query("SELECT id FROM users WHERE email = ?", [
      cleanEmail,
    ]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const clientIp = getClientIp(req);

    await connection.beginTransaction();
    const hashed = await bcrypt.hash(password, 10);

    const [userRes] = await connection.query(
      "INSERT INTO users (name, email, phone, password, role, status, registration_ip) VALUES (?, ?, ?, ?, ?, 'active', ?)",
      [name.trim(), cleanEmail, cleanPhone, hashed, normalizedRole, clientIp || null]
    );
    const userId = userRes.insertId;

    let sellerInfo = null;

    if (normalizedRole === "buyer") {
      await connection.query(
        "INSERT INTO customers (user_id, full_name, phone, email, city, state) VALUES (?, ?, ?, ?, ?, ?)",
        [userId, name.trim(), cleanPhone, cleanEmail, city || null, state || null]
      );
    } else {
      const studioName = business_name.trim();
      const eligibilityOk = eligibility_confirmed === true || eligibility_confirmed === "true" || eligibility_confirmed === 1;

      await connection.query(
        `INSERT INTO sellers
         (user_id, business_name, business_description, business_address, phone, city, state, craft_specialty, business_experience, eligibility_confirmed, approval_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          userId,
          studioName,
          business_description.trim(),
          business_address.trim(),
          cleanPhone,
          city || null,
          state || null,
          chosenCategory,
          business_experience.trim() || null,
          eligibilityOk ? 1 : 0,
        ]
      );

      await connection.query(
        `INSERT INTO seller_profiles
         (seller_id, brand_name, tagline, bio, location, craft_category, business_experience, verified, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'pending')`,
        [
          userId,
          studioName,
          "Handcrafted with intention",
          business_description.trim(),
          [city, state].filter(Boolean).join(", ") || business_address.trim(),
          chosenCategory,
          business_experience.trim() || null,
        ]
      );

      await connection.query(
        `INSERT INTO seller_verifications
         (seller_id, profile_submitted, profile_submitted_at, liveness_status, verification_status)
         VALUES (?, 1, NOW(), 'not_configured', 'pending')`,
        [userId]
      );

      await connection.query(
        `INSERT INTO seller_verification_logs
         (seller_id, actor_id, actor_role, action, previous_status, new_status, details, ip_address)
         VALUES (?, ?, 'seller', 'seller_registered', NULL, 'pending', ?, ?)`,
        [userId, userId, `Seller application initialized for studio "${studioName}".`, clientIp || null]
      );

      sellerInfo = {
        business_name: studioName,
        approval_status: "pending",
      };
    }

    await connection.commit();

    if (normalizedRole === "seller") {
      await evaluateSellerFraudRisk(userId).catch((err) =>
        console.error("Initial fraud evaluation error:", err)
      );
    }

    const token = signToken({ id: userId, role: normalizedRole });
    res.status(201).json({
      success: true,
      message:
        normalizedRole === "seller"
          ? "Seller account created in pending status. Complete verification steps for admin review."
          : "Customer account created successfully.",
      token,
      userId,
      user: {
        id: userId,
        name: name.trim(),
        email: cleanEmail,
        phone: cleanPhone,
        role: normalizedRole,
        status: "active",
        sellerInfo,
      },
    });
  } catch (error) {
    await connection.rollback();
    console.error("Register error:", error);
    res.status(500).json({ success: false, message: "Registration failed." });
  } finally {
    connection.release();
  }
}

async function login(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please enter both email and password.",
      });
    }

    const [users] = await db.query("SELECT * FROM users WHERE email = ?", [
      email.trim().toLowerCase(),
    ]);
    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = users[0];
    if (user.status === "suspended") {
      return res.status(403).json({
        success: false,
        message: "Your account is suspended. Please contact administrator.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    let sellerInfo = null;
    if (user.role === "seller") {
      const [sellers] = await db.query(
        "SELECT business_name, approval_status, rejection_reason FROM sellers WHERE user_id = ?",
        [user.id]
      );
      sellerInfo = sellers[0] || { business_name: user.name, approval_status: "pending" };
      if (sellerInfo.approval_status === "suspended") {
        return res.status(403).json({
          success: false,
          message: "Your seller studio is currently suspended.",
        });
      }
    }

    const token = signToken(user);
    res.json({
      success: true,
      message: "Signed in successfully.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        status: user.status,
        sellerInfo,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Sign in failed." });
  }
}

async function getProfile(req, res) {
  try {
    const [users] = await db.query(
      "SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = ?",
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    const user = users[0];
    let customerProfile = null;
    let sellerProfile = null;

    if (user.role === "buyer") {
      const [cust] = await db.query("SELECT * FROM customers WHERE user_id = ?", [user.id]);
      customerProfile = cust[0] || null;
    } else if (user.role === "seller") {
      const [sel] = await db.query(
        `SELECT s.*, sp.brand_name, sp.tagline, sp.bio, sp.location, sp.craft_category, sp.verified, sp.verification_status
         FROM sellers s
         LEFT JOIN seller_profiles sp ON sp.seller_id = s.user_id
         WHERE s.user_id = ?`,
        [user.id]
      );
      sellerProfile = sel[0] || null;
    }

    res.json({
      success: true,
      user,
      customerProfile,
      sellerProfile,
    });
  } catch (error) {
    console.error("Profile error:", error);
    res.status(500).json({ success: false, message: "Failed to load profile." });
  }
}

async function updateProfile(req, res) {
  try {
    const { name, phone, city, state } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Name is required." });
    }

    await db.query("UPDATE users SET name = ?, phone = ? WHERE id = ?", [
      name.trim(),
      (phone || "").trim() || null,
      req.user.id,
    ]);

    if (req.user.role === "buyer") {
      await db.query(
        `INSERT INTO customers (user_id, full_name, phone, email, city, state)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone), city = VALUES(city), state = VALUES(state)`,
        [
          req.user.id,
          name.trim(),
          (phone || "").trim() || null,
          req.user.email,
          city || null,
          state || null,
        ]
      );
    }

    res.json({ success: true, message: "Profile updated." });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({ success: false, message: "Failed to update profile." });
  }
}

module.exports = { register, login, getProfile, updateProfile };

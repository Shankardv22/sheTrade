const db = require("../config/db");

async function listAddresses(req, res) {
  try {
    const [addresses] = await db.query(
      "SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC",
      [req.user.id]
    );
    res.json({ success: true, addresses });
  } catch (error) {
    console.error("List addresses error:", error);
    res.status(500).json({ success: false, message: "Could not fetch saved addresses." });
  }
}

async function createAddress(req, res) {
  try {
    const {
      full_name,
      phone,
      email = "",
      address_line,
      city,
      state,
      pin_code,
      is_default = false,
    } = req.body;

    if (!full_name || !phone || !address_line || !city || !state || !pin_code) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required address fields.",
      });
    }

    if (is_default) {
      await db.query("UPDATE addresses SET is_default = 0 WHERE user_id = ?", [req.user.id]);
    }

    const [result] = await db.query(
      `INSERT INTO addresses (user_id, full_name, phone, email, address_line, city, state, pin_code, is_default)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        full_name.trim(),
        phone.trim(),
        email.trim() || req.user.email,
        address_line.trim(),
        city.trim(),
        state.trim(),
        pin_code.trim(),
        is_default ? 1 : 0,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Address saved.",
      addressId: result.insertId,
    });
  } catch (error) {
    console.error("Create address error:", error);
    res.status(500).json({ success: false, message: "Could not save address." });
  }
}

async function deleteAddress(req, res) {
  try {
    const [result] = await db.query("DELETE FROM addresses WHERE id = ? AND user_id = ?", [
      req.params.id,
      req.user.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Address not found." });
    }
    res.json({ success: true, message: "Address removed." });
  } catch (error) {
    console.error("Delete address error:", error);
    res.status(500).json({ success: false, message: "Could not delete address." });
  }
}

module.exports = { listAddresses, createAddress, deleteAddress };

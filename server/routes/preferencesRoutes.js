const express = require("express");
const db = require("../config/db");
const { optionalAuth } = require("../middleware/auth");

const router = express.Router();
const ALLOWED_LANGUAGES = new Set(["en", "kn", "hi"]);

router.get("/language", optionalAuth, async (req, res) => {
  try {
    const userId = req.user?.id || null;
    const sessionId = String(req.query.sessionId || "").trim().slice(0, 80) || null;

    if (userId) {
      const [rows] = await db.query(
        "SELECT language FROM user_language_preferences WHERE user_id = ? LIMIT 1",
        [userId]
      );
      if (rows.length > 0) {
        return res.json({ success: true, language: rows[0].language });
      }
    }

    if (sessionId) {
      const [rows] = await db.query(
        "SELECT language FROM user_language_preferences WHERE session_id = ? LIMIT 1",
        [sessionId]
      );
      if (rows.length > 0) {
        return res.json({ success: true, language: rows[0].language });
      }
    }

    return res.json({ success: true, language: "en" });
  } catch (error) {
    console.error("Get language preference error:", error);
    return res.status(500).json({ success: false, message: "Could not load language preference." });
  }
});

router.put("/language", optionalAuth, async (req, res) => {
  try {
    const language = String(req.body.language || "en").trim().toLowerCase();
    const sessionId = String(req.body.sessionId || "").trim().slice(0, 80) || null;

    if (!ALLOWED_LANGUAGES.has(language)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported language. Choose English (en), Kannada (kn), or Hindi (hi).",
      });
    }

    if (req.user?.id) {
      await db.query(
        `INSERT INTO user_language_preferences (user_id, session_id, language)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE language = VALUES(language), updated_at = NOW()`,
        [req.user.id, null, language]
      );
    } else if (sessionId) {
      await db.query(
        `INSERT INTO user_language_preferences (user_id, session_id, language)
         VALUES (NULL, ?, ?)
         ON DUPLICATE KEY UPDATE language = VALUES(language), updated_at = NOW()`,
        [sessionId, language]
      );
    }

    return res.json({ success: true, language });
  } catch (error) {
    console.error("Update language preference error:", error);
    return res.status(500).json({ success: false, message: "Could not save language preference." });
  }
});

module.exports = router;

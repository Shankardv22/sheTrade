const express = require("express");
const { register, login, getProfile, updateProfile } = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimit");

const router = express.Router();

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get("/me", authenticate, getProfile);
router.put("/me", authenticate, updateProfile);

module.exports = router;

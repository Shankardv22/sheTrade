const express = require("express");
const {
  getSellerDashboard,
  updateSellerProfile,
  updateSellerOrderStatus,
} = require("../controllers/sellerController");
const { authenticate, requireRole, requireApprovedSeller } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate, requireRole("seller", "admin"));
router.get("/dashboard", getSellerDashboard);
router.put("/profile", updateSellerProfile);
router.put("/orders/:orderId/status", requireApprovedSeller, updateSellerOrderStatus);

module.exports = router;

const express = require("express");
const {
  getOverview,
  listCustomers,
  listSellers,
  updateSellerStatus,
  updateUserStatus,
  listAllProducts,
  listAllOrders,
  updateOrderStatus,
} = require("../controllers/adminController");
const {
  listAdminVerifications,
  getAdminVerificationDetail,
  streamVerificationMedia,
  deleteVerificationMedia,
  reassessSellerRisk,
  adminDecision,
} = require("../controllers/verificationController");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate, requireRole("admin"));
router.get("/overview", getOverview);
router.get("/customers", listCustomers);
router.get("/sellers", listSellers);
router.put("/sellers/:id/status", updateSellerStatus);
router.put("/users/:id/status", updateUserStatus);
router.get("/products", listAllProducts);
router.get("/orders", listAllOrders);
router.put("/orders/:id/status", updateOrderStatus);

// Seller verification & AI fraud risk endpoints
router.get("/verifications", listAdminVerifications);
router.get("/verifications/:sellerId", getAdminVerificationDetail);
router.get("/verifications/:sellerId/media/:mediaId", streamVerificationMedia);
router.delete("/verifications/:sellerId/media/:mediaId", deleteVerificationMedia);
router.post("/verifications/:sellerId/reassess", reassessSellerRisk);
router.put("/verifications/:sellerId/decision", adminDecision);

module.exports = router;

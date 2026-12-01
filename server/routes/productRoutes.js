const express = require("express");
const {
  listProducts,
  getProductById,
  getMyProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImages,
} = require("../controllers/productController");
const {
  authenticate,
  optionalAuth,
  requireRole,
  requireApprovedSeller,
} = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

router.get("/", listProducts);
router.get("/my-products", authenticate, requireRole("seller", "admin"), getMyProducts);
router.post(
  "/upload-images",
  authenticate,
  requireRole("seller", "admin"),
  requireApprovedSeller,
  upload.array("images", 6),
  uploadProductImages
);
router.post("/add", authenticate, requireRole("seller", "admin"), requireApprovedSeller, createProduct);
router.post("/", authenticate, requireRole("seller", "admin"), requireApprovedSeller, createProduct);
router.put("/update/:id", authenticate, requireRole("seller", "admin"), requireApprovedSeller, updateProduct);
router.put("/:id", authenticate, requireRole("seller", "admin"), requireApprovedSeller, updateProduct);
router.delete("/delete/:id", authenticate, requireRole("seller", "admin"), requireApprovedSeller, deleteProduct);
router.delete("/:id", authenticate, requireRole("seller", "admin"), requireApprovedSeller, deleteProduct);
router.get("/:id", optionalAuth, getProductById);

module.exports = router;

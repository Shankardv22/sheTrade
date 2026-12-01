const express = require("express");
const {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoryController");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/", listCategories);
router.post("/", authenticate, requireRole("admin"), createCategory);
router.put("/:id", authenticate, requireRole("admin"), updateCategory);
router.delete("/:id", authenticate, requireRole("admin"), deleteCategory);

module.exports = router;

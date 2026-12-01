const express = require("express");
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  mergeGuestCart,
} = require("../controllers/cartController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);
router.get("/", getCart);
router.post("/add", addToCart);
router.post("/merge", mergeGuestCart);
router.put("/:productId", updateCartItem);
router.delete("/:productId", removeFromCart);

module.exports = router;

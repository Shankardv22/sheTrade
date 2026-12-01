const express = require("express");
const { getWishlist, toggleWishlist } = require("../controllers/wishlistController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);
router.get("/", getWishlist);
router.post("/toggle", toggleWishlist);
router.delete("/:productId", toggleWishlist);

module.exports = router;

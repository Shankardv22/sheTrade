const express = require("express");
const { listProductReviews, createReview } = require("../controllers/reviewController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.get("/product/:productId", listProductReviews);
router.post("/product/:productId", authenticate, createReview);

module.exports = router;

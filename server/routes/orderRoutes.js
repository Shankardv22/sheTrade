const express = require("express");
const { createOrder, getMyOrders, trackOrderByNumber } = require("../controllers/orderController");
const { authenticate, optionalAuth } = require("../middleware/auth");

const router = express.Router();

router.post("/", optionalAuth, createOrder);
router.get("/my-orders", authenticate, getMyOrders);
router.get("/track/:orderNumber", trackOrderByNumber);

module.exports = router;

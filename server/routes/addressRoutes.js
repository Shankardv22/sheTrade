const express = require("express");
const { listAddresses, createAddress, deleteAddress } = require("../controllers/addressController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);
router.get("/", listAddresses);
router.post("/", createAddress);
router.delete("/:id", deleteAddress);

module.exports = router;

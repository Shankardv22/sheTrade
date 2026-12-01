const express = require("express");
const {
  getMyVerificationStatus,
  sendEmailOtp,
  verifyEmailOtp,
  sendMobileOtp,
  verifyMobileOtp,
  submitBusinessProfile,
  submitLivenessMedia,
  submitRegistrationSelfie,
  submitSellerApplication,
} = require("../controllers/verificationController");
const { authenticate, requireRole } = require("../middleware/auth");
const { otpLimiter, verificationUploadLimiter } = require("../middleware/rateLimit");
const { privateUpload } = require("../middleware/privateUpload");

const router = express.Router();

router.use(authenticate, requireRole("seller", "admin"));

router.get("/status", getMyVerificationStatus);
router.post("/email/send", otpLimiter, sendEmailOtp);
router.post("/email/verify", otpLimiter, verifyEmailOtp);
router.post("/mobile/send", otpLimiter, sendMobileOtp);
router.post("/mobile/verify", otpLimiter, verifyMobileOtp);
router.put("/business-profile", submitBusinessProfile);
router.post(
  "/liveness",
  verificationUploadLimiter,
  privateUpload.single("selfie"),
  submitLivenessMedia
);
// Registration selfie — no timestamp/OTP requirement (called right after account creation)
router.post(
  "/registration-selfie",
  verificationUploadLimiter,
  privateUpload.single("selfie"),
  submitRegistrationSelfie
);
router.post("/submit", submitSellerApplication);

module.exports = router;

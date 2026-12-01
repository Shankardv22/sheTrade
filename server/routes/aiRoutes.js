const express = require("express");
const multer = require("multer");
const {
  recommendations,
  priceSuggestion,
  shoppingAssistant,
  getMentorCurriculum,
  saveMentorProgress,
  getMentorHistory,
  clearMentorHistory,
  mentorChat,
  getGrowthDashboard,
  createGrowthGoal,
  deleteGrowthGoal,
  getPhotoStyles,
  getPhotoHistory,
  enhanceProductPhoto,
  attachEnhancedPhotoToProduct,
  voiceShopping,
  visualSearch,
  reindexVisualSearch,
  descriptionGenerator,
  smartPricing,
} = require("../controllers/aiController");
const {
  optionalAuth,
  authenticate,
  requireRole,
  requireApprovedSeller,
} = require("../middleware/auth");

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, and WebP images are supported."), false);
    }
  },
});

const router = express.Router();

// Existing AI endpoints
router.get("/recommendations", optionalAuth, recommendations);
router.post("/price-suggestion", authenticate, requireRole("seller", "admin"), priceSuggestion);
router.post("/assistant", optionalAuth, shoppingAssistant);

// Phase 1 & 2: AI Business Mentor & Voice Mentor
router.get("/mentor/curriculum", optionalAuth, getMentorCurriculum);
router.post("/mentor/progress", authenticate, saveMentorProgress);
router.get("/mentor/history", optionalAuth, getMentorHistory);
router.delete("/mentor/history", optionalAuth, clearMentorHistory);
router.post("/mentor/chat", optionalAuth, mentorChat);

// Phase 3: AI Business Growth Assistant
router.get("/growth", authenticate, requireRole("seller", "admin"), getGrowthDashboard);
router.post("/growth/goals", authenticate, requireRole("seller", "admin"), createGrowthGoal);
router.delete("/growth/goals/:goalId", authenticate, requireRole("seller", "admin"), deleteGrowthGoal);

// Phase 4: AI Product Photo Studio
router.get("/photo-studio/styles", authenticate, requireRole("seller", "admin"), getPhotoStyles);
router.get("/photo-studio/history", authenticate, requireRole("seller", "admin"), getPhotoHistory);
router.post(
  "/photo-studio/enhance",
  authenticate,
  requireRole("seller", "admin"),
  requireApprovedSeller,
  memoryUpload.single("image"),
  enhanceProductPhoto
);
router.post(
  "/photo-studio/attach-to-product",
  authenticate,
  requireRole("seller", "admin"),
  requireApprovedSeller,
  attachEnhancedPhotoToProduct
);

// Phase 5: AI Voice Shopping
router.post("/voice-shopping", optionalAuth, voiceShopping);

// Phase 6: Visual Image Search
router.post("/visual-search", memoryUpload.single("image"), visualSearch);
router.post("/visual-search/reindex", authenticate, requireRole("seller", "admin"), reindexVisualSearch);

// Phase 7: Description Generator & Smart Pricing
router.post("/description-generator", authenticate, requireRole("seller", "admin"), descriptionGenerator);
router.post("/smart-pricing", authenticate, requireRole("seller", "admin"), smartPricing);

module.exports = router;

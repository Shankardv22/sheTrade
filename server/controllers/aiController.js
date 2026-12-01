const db = require("../config/db");
const { fetchImagesMap, hydrateProductRow } = require("./productController");
const {
  getProductRecommendations,
  suggestProductPrice,
  answerShoppingQuery,
} = require("../utils/aiEngine");

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://localhost:8001";

async function callPythonAI(path, options = {}) {
  const response = await fetch(`${AI_SERVICE_URL}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.detail || data.message || `AI service returned ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return data;
}

function resolveFullUploadUrl(req, relPath) {
  if (!relPath || !relPath.startsWith("/uploads/")) return relPath;
  return `${req.protocol}://${req.get("host")}${relPath}`;
}

async function recommendations(req, res) {
  try {
    const productId = req.query.productId ? Number(req.query.productId) : null;
    const limit = Math.min(12, Math.max(1, parseInt(req.query.limit, 10) || 4));

    const result = await getProductRecommendations({
      userId: req.user?.id || null,
      productId,
      limit,
    });

    const imgMap = await fetchImagesMap(result.products.map((p) => p.id));
    const hydrated = result.products.map((p) => hydrateProductRow(p, imgMap));

    res.json({
      success: true,
      mode: result.mode,
      source: result.source,
      products: hydrated,
    });
  } catch (error) {
    console.error("AI recommendations error:", error);
    res.status(500).json({ success: false, message: "Could not load recommendations." });
  }
}

async function priceSuggestion(req, res) {
  try {
    const { category = "", enteredPrice = "", productName = "" } = req.body;
    const suggestion = await suggestProductPrice({ category, enteredPrice, productName });
    res.json({ success: true, ...suggestion });
  } catch (error) {
    console.error("AI price suggestion error:", error);
    res.status(500).json({ success: false, message: "Could not compute price suggestion." });
  }
}

async function shoppingAssistant(req, res) {
  try {
    const { query = "" } = req.body;
    if (!query.trim()) {
      return res.status(400).json({ success: false, message: "Please enter a question." });
    }

    const [rows] = await db.query(
      `SELECT p.*, u.name AS seller_name, sp.brand_name
       FROM products p
       JOIN users u ON u.id = p.seller_id
       LEFT JOIN sellers s ON s.user_id = p.seller_id
       LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
       WHERE p.status = 'active' AND COALESCE(s.approval_status, 'approved') = 'approved'`
    );
    const imgMap = await fetchImagesMap(rows.map((r) => r.id));
    const hydrated = rows.map((r) => hydrateProductRow(r, imgMap));

    const answer = answerShoppingQuery({ query, products: hydrated });
    res.json({ success: true, ...answer });
  } catch (error) {
    console.error("AI assistant error:", error);
    res.status(500).json({ success: false, message: "Assistant could not process request." });
  }
}

// --- Python AI Service Proxies ---

async function getMentorCurriculum(req, res) {
  try {
    const userId = req.user?.id ? `?user_id=${req.user.id}` : "";
    const data = await callPythonAI(`/ai/mentor/curriculum${userId}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function saveMentorProgress(req, res) {
  try {
    const data = await callPythonAI("/ai/mentor/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...req.body, user_id: req.user.id }),
    });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function getMentorHistory(req, res) {
  try {
    const qs = new URLSearchParams();
    if (req.user?.id) qs.set("user_id", String(req.user.id));
    else if (req.query.session_id) qs.set("session_id", String(req.query.session_id));
    const data = await callPythonAI(`/ai/mentor/history?${qs.toString()}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function clearMentorHistory(req, res) {
  try {
    const qs = new URLSearchParams();
    if (req.user?.id) qs.set("user_id", String(req.user.id));
    else if (req.query.session_id) qs.set("session_id", String(req.query.session_id));
    const data = await callPythonAI(`/ai/mentor/history?${qs.toString()}`, { method: "DELETE" });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function mentorChat(req, res) {
  try {
    const data = await callPythonAI("/ai/mentor/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: req.user?.id || null,
        session_id: req.body.session_id || null,
        message: req.body.message || "",
        language: req.body.language || "en",
      }),
    });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function getGrowthDashboard(req, res) {
  try {
    const sellerId = req.user.role === "admin" && req.query.seller_id ? Number(req.query.seller_id) : req.user.id;
    const data = await callPythonAI(`/ai/growth/${sellerId}`);
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function createGrowthGoal(req, res) {
  try {
    const data = await callPythonAI("/ai/growth/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...req.body, seller_id: req.user.id }),
    });
    res.status(201).json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function deleteGrowthGoal(req, res) {
  try {
    const data = await callPythonAI(`/ai/growth/goals/${req.user.id}/${Number(req.params.goalId)}`, {
      method: "DELETE",
    });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function getPhotoStyles(req, res) {
  try {
    const data = await callPythonAI("/ai/photo-studio/styles");
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function getPhotoHistory(req, res) {
  try {
    const data = await callPythonAI(`/ai/photo-studio/history/${req.user.id}`);
    const history = (data.history || []).map((h) => ({
      ...h,
      original_url: resolveFullUploadUrl(req, h.original_path),
      enhanced_url: resolveFullUploadUrl(req, h.enhanced_path),
    }));
    res.json({ success: true, history });
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function enhanceProductPhoto(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please select a product image to enhance." });
    }
    const fd = new FormData();
    fd.append("seller_id", String(req.user.id));
    fd.append("background_style", req.body.background_style || "premium_studio");
    fd.append("enhance_lighting", String(req.body.enhance_lighting !== "false"));
    fd.append("remove_bg", String(req.body.remove_bg !== "false"));
    if (req.body.product_id) fd.append("product_id", String(req.body.product_id));
    fd.append("image", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname || "product.jpg");

    const data = await callPythonAI("/ai/photo-studio/enhance", { method: "POST", body: fd });
    res.status(201).json({
      ...data,
      original_url: resolveFullUploadUrl(req, data.original_path),
      enhanced_url: resolveFullUploadUrl(req, data.enhanced_path),
    });
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function attachEnhancedPhotoToProduct(req, res) {
  try {
    const { product_id, enhanced_url, history_id } = req.body;
    if (!product_id || !enhanced_url) {
      return res.status(400).json({ success: false, message: "Product ID and enhanced image URL are required." });
    }

    const [rows] = await db.query(
      "SELECT id, product_name, image FROM products WHERE id = ? AND seller_id = ?",
      [product_id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Product not found in your studio." });
    }

    const prod = rows[0];
    const currentImages = (prod.image || "").split("|").map((s) => s.trim()).filter(Boolean);
    const updatedImages = [enhanced_url, ...currentImages.filter((u) => u !== enhanced_url)];

    await db.query("UPDATE products SET image = ? WHERE id = ?", [updatedImages.join("|"), prod.id]);
    await db.query(
      "INSERT INTO product_images (product_id, image_url, alt_text, sort_order, is_primary) VALUES (?, ?, ?, 0, 1)",
      [prod.id, enhanced_url, `${prod.product_name} studio photo`]
    );
    if (history_id) {
      await db.query("UPDATE product_image_history SET saved_to_product = 1, product_id = ? WHERE id = ? AND seller_id = ?", [
        prod.id,
        history_id,
        req.user.id,
      ]);
    }

    fetch(`${AI_SERVICE_URL}/ai/visual-search/reindex`, { method: "POST" }).catch(() => {});
    res.json({ success: true, message: "Enhanced studio photo added to product gallery." });
  } catch (error) {
    console.error("Attach enhanced photo error:", error);
    res.status(500).json({ success: false, message: "Could not save photo to product." });
  }
}

async function voiceShopping(req, res) {
  try {
    const data = await callPythonAI("/ai/voice-shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: req.body.query || "",
        language: req.body.language || "en",
        context_product_ids: req.body.context_product_ids || [],
        user_id: req.user?.id || null,
      }),
    });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function visualSearch(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please upload or capture an image." });
    }
    const fd = new FormData();
    fd.append("sort_by", req.body.sort_by || "relevance");
    fd.append("image", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname || "query.jpg");
    const data = await callPythonAI("/ai/visual-search", { method: "POST", body: fd });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function reindexVisualSearch(req, res) {
  try {
    const data = await callPythonAI("/ai/visual-search/reindex", { method: "POST" });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function descriptionGenerator(req, res) {
  try {
    const data = await callPythonAI("/ai/description-generator", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...req.body, user_id: req.user?.id || null }),
    });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

async function smartPricing(req, res) {
  try {
    const data = await callPythonAI("/ai/smart-pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...req.body, user_id: req.user?.id || null }),
    });
    res.json(data);
  } catch (error) {
    res.status(error.status || 502).json({ success: false, message: error.message });
  }
}

module.exports = {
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
};

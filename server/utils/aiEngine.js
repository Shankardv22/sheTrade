const db = require("../config/db");

const COMPLEMENTARY_CATEGORIES = {
  "Homemade Chocolates": ["Homemade Sweets", "Home Decor"],
  "Homemade Sweets": ["Homemade Chocolates", "Pickles & Snacks", "Traditional Bags"],
  "Pickles & Snacks": ["Homemade Sweets", "Homemade Chocolates"],
  "Handmade Soaps": ["Skincare Products", "Home Decor"],
  "Skincare Products": ["Handmade Soaps", "Handmade Crafts"],
  "Handmade Handbags": ["Traditional Bags", "Jewellery"],
  "Traditional Bags": ["Jewellery", "Handmade Handbags"],
  Jewellery: ["Traditional Bags", "Handmade Handbags"],
  "Handmade Crafts": ["Home Decor", "Traditional Bags"],
  "Home Decor": ["Handmade Crafts", "Handmade Soaps"],
};

function isExternalAIConfigured() {
  return Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
}

async function getProductRecommendations({ userId = null, productId = null, limit = 4 }) {
  const [allProducts] = await db.query(
    `SELECT p.*, u.name AS seller_name, sp.brand_name
     FROM products p
     JOIN users u ON p.seller_id = u.id
     LEFT JOIN seller_profiles sp ON sp.seller_id = p.seller_id
     WHERE p.status = 'active' AND p.stock > 0`
  );

  if (allProducts.length === 0) {
    return { mode: "rule_based_analytics", reason: "No products available", products: [] };
  }

  let anchorCategories = new Set();
  const excludedIds = new Set();

  if (productId) {
    excludedIds.add(Number(productId));
    const current = allProducts.find((p) => p.id === Number(productId));
    if (current) {
      anchorCategories.add(current.category);
      (COMPLEMENTARY_CATEGORIES[current.category] || []).forEach((c) => anchorCategories.add(c));
    }
  }

  let personalizationSource = "curated_bestsellers";
  if (userId) {
    const [events] = await db.query(
      `SELECT be.product_id, be.event_type, p.category
       FROM browsing_events be
       JOIN products p ON p.id = be.product_id
       WHERE be.user_id = ?
       ORDER BY be.created_at DESC
       LIMIT 15`,
      [userId]
    );
    const [pastOrders] = await db.query(
      `SELECT oi.product_id, p.category
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.buyer_id = ?
       ORDER BY o.created_at DESC
       LIMIT 10`,
      [userId]
    );

    if (events.length > 0 || pastOrders.length > 0) {
      personalizationSource = "activity_and_purchase_history";
      events.forEach((e) => anchorCategories.add(e.category));
      pastOrders.forEach((o) => {
        anchorCategories.add(o.category);
        (COMPLEMENTARY_CATEGORIES[o.category] || []).forEach((c) => anchorCategories.add(c));
      });
    }
  }

  const scored = allProducts
    .filter((p) => !excludedIds.has(p.id))
    .map((p) => {
      let score = 0;
      if (anchorCategories.has(p.category)) score += 5;
      if (p.is_best_seller) score += 2;
      if (p.is_featured) score += 1.5;
      if (p.is_new_arrival) score += 1;
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score || b.product.id - a.product.id)
    .slice(0, limit)
    .map((x) => x.product);

  return {
    mode: isExternalAIConfigured() ? "hybrid_ai" : "rule_based_analytics",
    source: personalizationSource,
    products: scored,
  };
}

async function suggestProductPrice({ category, enteredPrice, productName }) {
  const [catProducts] = await db.query(
    "SELECT price, product_name FROM products WHERE category = ? AND status = 'active'",
    [category || ""]
  );
  const [allProducts] = await db.query(
    "SELECT price FROM products WHERE status = 'active'"
  );

  const sample = catProducts.length > 0 ? catProducts : allProducts;
  const prices = sample.map((r) => Number(r.price)).filter((n) => n > 0).sort((a, b) => a - b);

  const avg = prices.length
    ? Math.round(prices.reduce((sum, v) => sum + v, 0) / prices.length)
    : 450;
  const min = prices.length ? prices[0] : 150;
  const max = prices.length ? prices[prices.length - 1] : 900;
  const mid = prices.length ? prices[Math.floor(prices.length / 2)] : 450;

  const parsedEntered = Number(enteredPrice);
  const hasEntered = Number.isFinite(parsedEntered) && parsedEntered > 0;

  let recommendedPrice = Math.round((mid * 0.6 + avg * 0.4) / 10) * 10;
  let positioning = "Balanced Artisan Pricing";
  let explanation = "";

  if (hasEntered) {
    if (parsedEntered < min * 0.85) {
      recommendedPrice = Math.round(Math.max(min, avg * 0.88) / 10) * 10;
      positioning = "Underpriced Risk";
      explanation = `Your entered price (₹${parsedEntered}) is noticeably below the ${category || "marketplace"} range (₹${min}–₹${max}). Handmade craft carries material and studio time value; pricing around ₹${recommendedPrice} protects your margin while staying competitive.`;
    } else if (parsedEntered > max * 1.25) {
      recommendedPrice = Math.round(Math.min(max * 1.1, avg * 1.2) / 10) * 10;
      positioning = "Premium Tier";
      explanation = `Your entered price (₹${parsedEntered}) sits above the current ${category || "marketplace"} ceiling (₹${max}). Unless it is a bespoke gift hamper or heirloom piece, ₹${recommendedPrice} typically converts faster on SheTrade.`;
    } else {
      recommendedPrice = Math.round(((parsedEntered + avg) / 2) / 10) * 10;
      positioning = "Optimal Market Fit";
      explanation = `₹${parsedEntered} aligns well with SheTrade's ${category || "handmade"} benchmark (average ₹${avg}, median ₹${mid}). Rounding to ₹${recommendedPrice} maintains healthy artisan margins and buyer appeal.`;
    }
  } else {
    explanation = `Based on ${sample.length} active ${category || "marketplace"} listings (₹${min}–₹${max}, average ₹${avg}), a starting price of ₹${recommendedPrice} positions your product competitively.`;
  }

  return {
    mode: "rule_based_analytics",
    externalAiConnected: isExternalAIConfigured(),
    category: category || "General Handmade",
    productName: productName || "",
    benchmark: {
      sampleSize: prices.length,
      min,
      max,
      average: avg,
      median: mid,
    },
    recommendedPrice,
    positioning,
    explanation,
  };
}

function generateSellerInsights({ products, orderItems, orders }) {
  const salesByProduct = new Map();
  for (const item of orderItems) {
    const prev = salesByProduct.get(item.product_id) || { units: 0, revenue: 0 };
    salesByProduct.set(item.product_id, {
      units: prev.units + Number(item.quantity),
      revenue: prev.revenue + Number(item.quantity) * Number(item.price),
    });
  }

  const enriched = products.map((p) => {
    const stat = salesByProduct.get(p.id) || { units: 0, revenue: 0 };
    return {
      id: p.id,
      name: p.product_name,
      category: p.category,
      price: Number(p.price),
      stock: Number(p.stock),
      unitsSold: stat.units,
      revenue: stat.revenue,
    };
  });

  const bestSellers = [...enriched]
    .filter((p) => p.unitsSold > 0)
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold)
    .slice(0, 3);

  const lowSales = [...enriched]
    .filter((p) => p.unitsSold === 0)
    .slice(0, 4);

  const lowStockAlerts = enriched.filter((p) => p.stock <= 5);

  const totalRevenue = enriched.reduce((sum, p) => sum + p.revenue, 0);
  const totalUnits = enriched.reduce((sum, p) => sum + p.unitsSold, 0);

  const marketingIdeas = [];
  if (bestSellers.length > 0) {
    marketingIdeas.push(
      `Bundle your top performer "${bestSellers[0].name}" with a complementary item for festive gifting packs.`
    );
  } else {
    marketingIdeas.push(
      "Create a curated festive gift combo (2–3 complementary items) to boost first-time buyer conversions."
    );
  }
  if (lowSales.length > 0) {
    marketingIdeas.push(
      `Refresh photography angles and add behind-the-scenes craft details for "${lowSales[0].name}" to improve discovery.`
    );
  }
  if (lowStockAlerts.length > 0) {
    marketingIdeas.push(
      `Restock "${lowStockAlerts[0].name}" (${lowStockAlerts[0].stock} left) before weekend traffic peaks.`
    );
  }
  marketingIdeas.push(
    "Highlight preservative-free, small-batch origin stories in the first sentence of your product description."
  );

  return {
    mode: "rule_based_analytics",
    externalAiConnected: isExternalAIConfigured(),
    summary: {
      totalProducts: products.length,
      totalOrders: orders.length,
      totalUnitsSold: totalUnits,
      totalRevenue,
    },
    bestSellers,
    lowSales,
    lowStockAlerts,
    marketingIdeas,
  };
}

function answerShoppingQuery({ query, products }) {
  const lower = (query || "").toLowerCase();
  const budgetMatch = lower.match(/(?:under|below|within|less than|max|budget of|rs\.?|₹)\s*(\d+)/);
  const budget = budgetMatch ? Number(budgetMatch[1]) : null;

  const categoryKeywords = [
    { match: ["chocolate", "truffle", "cocoa"], categories: ["Homemade Chocolates"] },
    { match: ["sweet", "mithai", "laddoo", "kaju", "festive"], categories: ["Homemade Sweets"] },
    { match: ["pickle", "snack", "chakli", "achaar", "food"], categories: ["Pickles & Snacks", "Homemade Chocolates", "Homemade Sweets"] },
    { match: ["soap", "bath"], categories: ["Handmade Soaps"] },
    { match: ["skin", "serum", "oil", "face", "clay", "beauty"], categories: ["Skincare Products", "Handmade Soaps"] },
    { match: ["handbag", "tote", "purse"], categories: ["Handmade Handbags", "Traditional Bags"] },
    { match: ["potli", "traditional bag", "ethnic bag", "clutch"], categories: ["Traditional Bags", "Handmade Handbags"] },
    { match: ["jewel", "necklace", "choker", "earring", "jhumka", "pearl"], categories: ["Jewellery"] },
    { match: ["craft", "terracotta", "warli", "vase", "pottery"], categories: ["Handmade Crafts"] },
    { match: ["decor", "brass", "urli", "tray", "home"], categories: ["Home Decor", "Handmade Crafts"] },
    { match: ["gift", "present", "hamper", "diwali", "wedding"], categories: ["Homemade Chocolates", "Homemade Sweets", "Jewellery", "Home Decor", "Traditional Bags"] },
  ];

  let matchedCategories = [];
  for (const rule of categoryKeywords) {
    if (rule.match.some((kw) => lower.includes(kw))) {
      matchedCategories = [...new Set([...matchedCategories, ...rule.categories])];
    }
  }

  let results = products.filter((p) => p.status === "active" && p.stock > 0);
  if (matchedCategories.length > 0) {
    results = results.filter((p) => matchedCategories.includes(p.category));
  }
  if (budget) {
    results = results.filter((p) => Number(p.price) <= budget);
  }

  if (lower.includes("best") || lower.includes("popular")) {
    results = [...results].sort((a, b) => (b.is_best_seller ? 1 : 0) - (a.is_best_seller ? 1 : 0));
  } else if (lower.includes("cheap") || lower.includes("affordable")) {
    results = [...results].sort((a, b) => Number(a.price) - Number(b.price));
  }

  const picked = results.slice(0, 4);
  let reply = "";
  if (picked.length > 0) {
    const budgetText = budget ? ` within ₹${budget}` : "";
    reply = `Here are thoughtful handmade picks${budgetText} from our women-led studios:`;
  } else {
    reply = `I couldn't find an exact match${budget ? ` under ₹${budget}` : ""}. Try exploring Handmade Soaps (₹150), Homemade Chocolates (₹250), or Pickles & Snacks (₹320).`;
  }

  return {
    mode: "rule_based_assistant",
    externalAiConnected: isExternalAIConfigured(),
    reply,
    suggestions: picked,
  };
}

module.exports = {
  isExternalAIConfigured,
  getProductRecommendations,
  suggestProductPrice,
  generateSellerInsights,
  answerShoppingQuery,
};

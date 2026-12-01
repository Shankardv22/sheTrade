const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5001/api";

function getToken() {
  return localStorage.getItem("shetrade_token") || "";
}

async function request(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.message || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  getProfile: () => request("/auth/me"),
  updateProfile: (payload) => request("/auth/me", { method: "PUT", body: JSON.stringify(payload) }),

  // Products & Categories
  getProducts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const query = qs.toString();
    return request(`/products${query ? `?${query}` : ""}`);
  },
  getProduct: (id) => request(`/products/${id}`),
  getCategories: () => request("/categories"),
  createCategory: (payload) =>
    request("/categories", { method: "POST", body: JSON.stringify(payload) }),
  updateCategory: (id, payload) =>
    request(`/categories/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteCategory: (id) => request(`/categories/${id}`, { method: "DELETE" }),

  // Cart & Wishlist
  getCart: () => request("/cart"),
  addToCart: (product_id, quantity = 1) =>
    request("/cart/add", { method: "POST", body: JSON.stringify({ product_id, quantity }) }),
  updateCartItem: (productId, quantity) =>
    request(`/cart/${productId}`, { method: "PUT", body: JSON.stringify({ quantity }) }),
  removeFromCart: (productId) => request(`/cart/${productId}`, { method: "DELETE" }),
  mergeCart: (items) => request("/cart/merge", { method: "POST", body: JSON.stringify({ items }) }),

  getWishlist: () => request("/wishlist"),
  toggleWishlist: (product_id) =>
    request("/wishlist/toggle", { method: "POST", body: JSON.stringify({ product_id }) }),

  // Addresses & Orders
  getAddresses: () => request("/addresses"),
  createAddress: (payload) =>
    request("/addresses", { method: "POST", body: JSON.stringify(payload) }),
  deleteAddress: (id) => request(`/addresses/${id}`, { method: "DELETE" }),

  createOrder: (payload) => request("/orders", { method: "POST", body: JSON.stringify(payload) }),
  getMyOrders: () => request("/orders/my-orders"),
  trackOrder: (orderNumber) => request(`/orders/track/${encodeURIComponent(orderNumber)}`),

  // Reviews
  getReviews: (productId) => request(`/reviews/product/${productId}`),
  createReview: (productId, payload) =>
    request(`/reviews/product/${productId}`, { method: "POST", body: JSON.stringify(payload) }),

  // Seller
  getSellerDashboard: () => request("/seller/dashboard"),
  getMyProducts: () => request("/products/my-products"),
  createProduct: (payload) =>
    request("/products/add", { method: "POST", body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/products/update/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteProduct: (id) => request(`/products/delete/${id}`, { method: "DELETE" }),
  uploadImages: (formData) =>
    request("/products/upload-images", { method: "POST", body: formData }),
  updateSellerProfile: (payload) =>
    request("/seller/profile", { method: "PUT", body: JSON.stringify(payload) }),
  updateSellerOrderStatus: (orderId, status) =>
    request(`/seller/orders/${orderId}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),

  // Admin
  getAdminOverview: () => request("/admin/overview"),
  getAdminCustomers: () => request("/admin/customers"),
  getAdminSellers: () => request("/admin/sellers"),
  updateAdminSellerStatus: (id, approval_status) =>
    request(`/admin/sellers/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ approval_status }),
    }),
  updateAdminUserStatus: (id, status) =>
    request(`/admin/users/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),
  getAdminProducts: () => request("/admin/products"),
  getAdminOrders: () => request("/admin/orders"),
  updateAdminOrderStatus: (id, status) =>
    request(`/admin/orders/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    }),

  // Seller Verification & Fraud Review
  getVerificationStatus: () => request("/verification/status"),
  sendEmailOtp: () => request("/verification/email/send", { method: "POST" }),
  verifyEmailOtp: (otp) =>
    request("/verification/email/verify", { method: "POST", body: JSON.stringify({ otp }) }),
  sendMobileOtp: () => request("/verification/mobile/send", { method: "POST" }),
  verifyMobileOtp: (otp) =>
    request("/verification/mobile/verify", { method: "POST", body: JSON.stringify({ otp }) }),
  submitBusinessProfile: (payload) =>
    request("/verification/business-profile", { method: "PUT", body: JSON.stringify(payload) }),
  submitLivenessMedia: (formData) =>
    request("/verification/liveness", { method: "POST", body: formData }),
  submitSellerApplication: () => request("/verification/submit", { method: "POST" }),

  getAdminVerifications: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== "all") qs.set(k, v);
    });
    const query = qs.toString();
    return request(`/admin/verifications${query ? `?${query}` : ""}`);
  },
  getAdminVerificationDetail: (sellerId) => request(`/admin/verifications/${sellerId}`),
  reassessSellerRisk: (sellerId) =>
    request(`/admin/verifications/${sellerId}/reassess`, { method: "POST" }),
  adminVerificationDecision: (sellerId, payload) =>
    request(`/admin/verifications/${sellerId}/decision`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  fetchAdminVerificationMediaBlob: async (sellerId, mediaId) => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/admin/verifications/${sellerId}/media/${mediaId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error("Could not load verification media.");
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },
  deleteAdminVerificationMedia: (sellerId, mediaId) =>
    request(`/admin/verifications/${sellerId}/media/${mediaId}`, { method: "DELETE" }),

  // AI & Community
  getRecommendations: (productId = "", limit = 4) =>
    request(`/ai/recommendations?${productId ? `productId=${productId}&` : ""}limit=${limit}`),
  getPriceSuggestion: (payload) =>
    request("/ai/price-suggestion", { method: "POST", body: JSON.stringify(payload) }),
  askAssistant: (query) =>
    request("/ai/assistant", { method: "POST", body: JSON.stringify({ query }) }),

  // Phase 1 & 2: AI Business Mentor & Voice Mentor
  getMentorCurriculum: () => request("/ai/mentor/curriculum"),
  saveMentorProgress: (payload) =>
    request("/ai/mentor/progress", { method: "POST", body: JSON.stringify(payload) }),
  getMentorHistory: (sessionId = "") =>
    request(`/ai/mentor/history${sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ""}`),
  clearMentorHistory: (sessionId = "") =>
    request(`/ai/mentor/history${sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : ""}`, {
      method: "DELETE",
    }),
  mentorChat: (payload) =>
    request("/ai/mentor/chat", { method: "POST", body: JSON.stringify(payload) }),

  // Phase 3: AI Business Growth Assistant
  getGrowthDashboard: () => request("/ai/growth"),
  createGrowthGoal: (payload) =>
    request("/ai/growth/goals", { method: "POST", body: JSON.stringify(payload) }),
  deleteGrowthGoal: (goalId) =>
    request(`/ai/growth/goals/${goalId}`, { method: "DELETE" }),

  // Phase 4: AI Product Photo Studio
  getPhotoStyles: () => request("/ai/photo-studio/styles"),
  getPhotoHistory: () => request("/ai/photo-studio/history"),
  enhanceProductPhoto: (formData) =>
    request("/ai/photo-studio/enhance", { method: "POST", body: formData }),
  attachEnhancedPhoto: (payload) =>
    request("/ai/photo-studio/attach-to-product", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Phase 5 & 6: Voice Shopping & Visual Image Search
  voiceShopping: (payload) =>
    request("/ai/voice-shopping", { method: "POST", body: JSON.stringify(payload) }),
  visualSearch: (formData) =>
    request("/ai/visual-search", { method: "POST", body: formData }),

  // Phase 7: Description Generator & Smart Pricing
  generateDescription: (payload) =>
    request("/ai/description-generator", { method: "POST", body: JSON.stringify(payload) }),
  calculateSmartPrice: (payload) =>
    request("/ai/smart-pricing", { method: "POST", body: JSON.stringify(payload) }),

  subscribeNewsletter: (email) =>
    request("/customers/newsletter", { method: "POST", body: JSON.stringify({ email }) }),
  getArtisans: () => request("/customers/artisans"),

  // Multilingual Preferences
  getLanguagePreference: (sessionId = "") =>
    request(
      `/preferences/language${sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : ""}`
    ),
  saveLanguagePreference: (language, sessionId = "") =>
    request("/preferences/language", {
      method: "PUT",
      body: JSON.stringify({ language, sessionId }),
    }),
};

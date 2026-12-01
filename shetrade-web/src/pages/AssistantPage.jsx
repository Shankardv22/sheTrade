import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Camera,
  Check,
  Heart,
  Image as ImageIcon,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  ShoppingBag,
  Sparkles,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import { useVoiceAssistant } from "../hooks/useVoiceAssistant";
import { translateCategory } from "../utils/i18nHelpers";
import BackButton from "../components/BackButton";
import CameraScannerModal from "../components/CameraScannerModal";

const VOICE_LANGS = [
  { code: "en", label: "English" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "hi", label: "हिन्दी" },
];

const SAMPLE_VOICE_PROMPTS = {
  en: [
    "Show me handmade bags under 800 rupees",
    "Find birthday gifts for my mother",
    "Show homemade chocolates",
    "Add this chocolate box to my cart",
  ],
  kn: [
    "500 ರೂಪಾಯಿ ಒಳಗೆ ಉಡುಗೊರೆ ತೋರಿಸಿ",
    "ಹೋಮ್‌ಮೇಡ್ ಚಾಕೊಲೇಟ್ ತೋರಿಸಿ",
  ],
  hi: [
    "500 रुपये के अंदर गिफ्ट दिखाइए",
    "घर की बनी चॉकलेट दिखाइए",
  ],
};

export default function AssistantPage({ initialTab = "voice" }) {
  const { addToCart, toggleWishlist, isWishlisted, notify } = useStore();
  const { t, i18n } = useTranslation();
  const location = useLocation();

  const [tab, setTab] = useState(initialTab);
  const language = ["en", "kn", "hi"].includes(i18n.language) ? i18n.language : "en";
  const setLanguage = (lng) => {
    i18n.changeLanguage(lng);
  };

  // Voice Shopping state
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingConfirmProduct, setPendingConfirmProduct] = useState(null);
  const [messages, setMessages] = useState([
    {
      from: "ai",
      language: "en",
      text: "Welcome to SheTrade Voice Shopping. Ask by voice or text in English, Kannada, or Hindi to search real products, check availability, or add an item to your bag.",
      products: [],
    },
  ]);

  // Visual Search state
  const [queryFile, setQueryFile] = useState(null);
  const [queryPreview, setQueryPreview] = useState("");
  const [sortBy, setSortBy] = useState("relevance");
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualResult, setVisualResult] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const handledScanRef = useRef(0);

  const lastProductIds = useMemo(
    () =>
      [...messages]
        .reverse()
        .find((m) => m.products?.length)
        ?.products.map((p) => p.id) || [],
    [messages]
  );

  const runVisualSearch = useCallback(
    async (fileObj, sortOverride = sortBy) => {
      if (!fileObj) return;
      const fd = new FormData();
      fd.append("image", fileObj);
      fd.append("sort_by", sortOverride);
      try {
        setVisualLoading(true);
        const res = await api.visualSearch(fd);
        setVisualResult(res);
      } catch (err) {
        notify(err.message || "Visual search failed.", "error");
      } finally {
        setVisualLoading(false);
      }
    },
    [notify, sortBy]
  );

  // Accept captured File pushed from Navbar Camera Scan Modal
  useEffect(() => {
    const file = location.state?.capturedFile;
    const stamp = location.state?.capturedAt || 0;
    if (file && stamp !== handledScanRef.current) {
      handledScanRef.current = stamp;
      const preview = URL.createObjectURL(file);
      Promise.resolve().then(() => {
        setTab("visual");
        setQueryFile(file);
        setQueryPreview(preview);
        runVisualSearch(file, sortBy);
      });
    }
  }, [location.state, runVisualSearch, sortBy]);

  const sendVoiceQuery = useCallback(
    async (textOverride, autoSpeak = false) => {
      const query = (textOverride ?? input).trim();
      if (!query || loading) return null;

      setMessages((prev) => [...prev, { from: "user", text: query, products: [] }]);
      setInput("");

      try {
        setLoading(true);
        const res = await api.voiceShopping({
          query,
          language,
          context_product_ids: lastProductIds,
        });
        const aiMsg = {
          from: "ai",
          language: res.language,
          text: res.reply,
          products: res.products || [],
        };
        setMessages((prev) => [...prev, aiMsg]);
        setPendingConfirmProduct(res.pending_cart_product || null);
        return { ...aiMsg, autoSpeak };
      } catch (err) {
        const msg = err.message || "Could not process voice shopping request.";
        setMessages((prev) => [...prev, { from: "ai", text: msg, products: [] }]);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [input, loading, language, lastProductIds]
  );

  const voice = useVoiceAssistant({
    language,
    onTranscript: async (transcript) => {
      const res = await sendVoiceQuery(transcript, true);
      if (res?.text) {
        voice.speak(res.text, res.language);
      }
    },
  });

  const handleSubmitText = async (e) => {
    e.preventDefault();
    await sendVoiceQuery(input, false);
  };

  const confirmAddPending = async () => {
    if (!pendingConfirmProduct) return;
    await addToCart(pendingConfirmProduct, 1);
    setPendingConfirmProduct(null);
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQueryFile(file);
    setQueryPreview(URL.createObjectURL(file));
    runVisualSearch(file, sortBy);
  };

  const handleScannerCaptured = (file) => {
    setScannerOpen(false);
    setQueryFile(file);
    setQueryPreview(URL.createObjectURL(file));
    runVisualSearch(file, sortBy);
  };

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 1080 }}>
        <BackButton fallbackTo="/shop" />

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
            alignItems: "flex-end",
            marginBottom: 24,
          }}
        >
          <div>
            <span className="eyebrow">{t("assistant.eyebrow")}</span>
            <h1 className="serif" style={{ fontSize: "clamp(2rem, 3.8vw, 3.1rem)", marginTop: 6 }}>
              {tab === "voice" ? t("assistant.tabVoice") : t("assistant.tabVisual")}
            </h1>
            <p style={{ color: "var(--charcoal-soft)", maxWidth: 640, marginTop: 6 }}>
              {t("assistant.subtitle")}
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className={`btn btn-sm ${tab === "voice" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setTab("voice")}
            >
              <Mic size={14} /> {t("assistant.tabVoice")}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${tab === "visual" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setTab("visual")}
            >
              <ImageIcon size={14} /> {t("assistant.tabVisual")}
            </button>
          </div>
        </div>

        {/* TAB 1: VOICE SHOPPING */}
        {tab === "voice" && (
          <div className="panel" style={{ padding: 32 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${voice.isListening ? "btn-rose" : "btn-primary"}`}
                  disabled={!voice.voiceSupported}
                  onClick={voice.isListening ? voice.stopListening : voice.startListening}
                >
                  {voice.isListening ? <MicOff size={15} /> : <Mic size={15} />}
                  {voice.isListening ? "Stop Listening" : "Speak Request"}
                </button>

                {voice.isSpeaking && !voice.isPaused && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={voice.pauseSpeaking}>
                    <Pause size={14} /> Pause Audio
                  </button>
                )}
                {voice.isPaused && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={voice.resumeSpeaking}>
                    <Play size={14} /> Resume Audio
                  </button>
                )}
                {voice.isSpeaking && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={voice.stopSpeaking}>
                    <Volume2 size={14} /> Stop
                  </button>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className="eyebrow">{t("languages.label")}</span>
                <select
                  className="select"
                  style={{ width: "auto" }}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {VOICE_LANGS.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pendingConfirmProduct && (
              <div
                className="notice-banner"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div>
                  <strong>{t("common.addToBag")}:</strong>{" "}
                  <strong>{pendingConfirmProduct.product_name}</strong> (₹
                  {pendingConfirmProduct.price})
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={confirmAddPending}>
                    <Check size={14} /> {t("common.addToBag")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPendingConfirmProduct(null)}
                  >
                    <X size={14} /> {t("common.cancel")}
                  </button>
                </div>
              </div>
            )}

            <div
              style={{
                background: "var(--ivory)",
                border: "1px solid var(--border)",
                padding: 20,
                minHeight: 320,
                maxHeight: 520,
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                marginBottom: 16,
              }}
            >
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  style={{
                    alignSelf: msg.from === "user" ? "flex-end" : "flex-start",
                    maxWidth: msg.products?.length ? "100%" : "82%",
                    width: msg.products?.length ? "100%" : "auto",
                  }}
                >
                  <div
                    style={{
                      background: msg.from === "user" ? "var(--charcoal)" : "var(--white)",
                      color: msg.from === "user" ? "var(--ivory)" : "var(--charcoal)",
                      border: "1px solid var(--border)",
                      padding: "12px 16px",
                      fontSize: "0.94rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <span>{msg.text}</span>
                    {msg.from === "ai" && voice.ttsSupported && (
                      <button
                        type="button"
                        className="icon-action"
                        aria-label="Read aloud"
                        onClick={() => voice.speak(msg.text, msg.language || language)}
                      >
                        <Volume2 size={15} />
                      </button>
                    )}
                  </div>

                  {msg.products?.length > 0 && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                        gap: 12,
                        marginTop: 12,
                      }}
                    >
                      {msg.products.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            background: "var(--white)",
                            border: "1px solid var(--border)",
                            padding: 12,
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          <img
                            src={item.image}
                            alt={item.product_name}
                            style={{ width: "100%", aspectRatio: "1/1", objectFit: "cover" }}
                          />
                          <span style={{ fontSize: "0.7rem", textTransform: "uppercase", color: "var(--sage)" }}>
                            {translateCategory(item.category, t)}
                          </span>
                          <strong className="serif" style={{ fontSize: "1.14rem" }}>
                            {item.product_name}
                          </strong>
                          <span style={{ fontWeight: 600 }}>
                            ₹{Number(item.price).toLocaleString("en-IN")} · {item.stock} left
                          </span>
                          <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ flex: 1 }}
                              onClick={() => setPendingConfirmProduct(item)}
                            >
                              <ShoppingBag size={13} /> {t("common.addToBag")}
                            </button>
                            <Link to={`/product/${item.id}`} className="btn btn-secondary btn-sm">
                              {t("common.viewProduct")}
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
              {(SAMPLE_VOICE_PROMPTS[language] || SAMPLE_VOICE_PROMPTS.en).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => sendVoiceQuery(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmitText} style={{ display: "flex", gap: 10 }}>
              <input
                className="input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t("assistant.voicePromptPlaceholder")}
              />
              <button type="submit" className="btn btn-primary" disabled={loading}>
                <Send size={15} /> {loading ? "..." : t("common.search")}
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: FIND PRODUCTS WITH AI (GALLERY UPLOAD + LIVE CAMERA SCANNER) */}
        {tab === "visual" && (
          <div style={{ display: "grid", gap: 24 }}>
            <div className="panel" style={{ padding: 32 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Sparkles size={16} color="#B77C78" />
                <span className="eyebrow">{t("assistant.tabVisual")}</span>
              </div>
              <h2 className="serif" style={{ fontSize: "1.95rem", marginBottom: 8 }}>
                {t("assistant.tabVisual")}
              </h2>
              <p style={{ color: "var(--charcoal-soft)", marginBottom: 20 }}>
                {t("assistant.subtitle")}
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                <label className="btn btn-primary btn-sm" style={{ cursor: "pointer" }}>
                  <Upload size={14} /> {t("assistant.uploadGallery")}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImagePick}
                    style={{ display: "none" }}
                  />
                </label>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setScannerOpen(true)}
                >
                  <Camera size={14} /> {t("assistant.liveCameraScan")}
                </button>

                {queryFile && (
                  <select
                    className="select"
                    style={{ width: "auto" }}
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value);
                      runVisualSearch(queryFile, e.target.value);
                    }}
                  >
                    <option value="relevance">{t("assistant.sortRelevance")}</option>
                    <option value="price_asc">{t("assistant.sortPriceAsc")}</option>
                    <option value="price_desc">{t("assistant.sortPriceDesc")}</option>
                  </select>
                )}
              </div>

              {queryPreview && (
                <div style={{ marginTop: 22, display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
                  <img
                    src={queryPreview}
                    alt="Uploaded query"
                    style={{ width: 150, height: 150, objectFit: "cover", border: "1px solid var(--border)" }}
                  />
                  {visualLoading ? (
                    <span>{t("assistant.analyzing")}</span>
                  ) : (
                    visualResult?.analysis && (
                      <div style={{ display: "grid", gap: 6, fontSize: "0.92rem" }}>
                        {visualResult.analysis.product_type && (
                          <div>
                            <strong>{t("assistant.detectedType")}:</strong>{" "}
                            {visualResult.analysis.product_type}
                          </div>
                        )}
                        <div>
                          <strong>{t("assistant.detectedCategory")}:</strong>{" "}
                          {translateCategory(visualResult.analysis.predicted_category, t)}
                        </div>
                        <div>
                          <strong>{t("assistant.detectedColor")}:</strong>{" "}
                          {visualResult.analysis.dominant_color}
                        </div>
                        <div>
                          <strong>{t("assistant.detectedStyle")}:</strong>{" "}
                          {visualResult.analysis.style}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--charcoal-soft)" }}>
                          Index model: {visualResult.analysis.model_name}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {visualResult && !visualLoading && visualResult.matches?.length === 0 && (
              <div className="panel" style={{ padding: 32, textAlign: "center" }}>
                <h3 className="serif" style={{ fontSize: "1.65rem", marginBottom: 8 }}>
                  {t("assistant.lowMatchTitle")}
                </h3>
                <p style={{ color: "var(--charcoal-soft)", maxWidth: 580, margin: "0 auto 18px" }}>
                  {t("assistant.lowMatchBody")}
                </p>
                <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                  {["Food", "Beauty", "Fashion", "Jewellery", "Home Decor"].map((dept) => (
                    <Link
                      key={dept}
                      to={`/shop?category=${encodeURIComponent(dept)}`}
                      className="btn btn-outline btn-sm"
                    >
                      {translateCategory(dept, t)}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {visualResult?.matches?.length > 0 && (
              <div>
                <h3 className="serif" style={{ fontSize: "1.9rem", marginBottom: 18 }}>
                  {t("assistant.tabVisual")} ({visualResult.matches.length})
                </h3>
                <div className="product-grid">
                  {visualResult.matches.map((m) => {
                    const wishlisted = isWishlisted(m.id);
                    return (
                      <article className="product-card" key={m.id}>
                        <div className="product-card-media">
                          <Link to={`/product/${m.id}`}>
                            <img
                              src={m.image}
                              alt={m.product_name}
                              onError={(e) => {
                                e.currentTarget.src = "/images/fallback-product.svg";
                              }}
                            />
                          </Link>
                          <span className="product-badge">
                            {t("assistant.similarityScore", { score: m.similarity_score })}
                          </span>
                          <button
                            type="button"
                            className={`wishlist-fab ${wishlisted ? "active" : ""}`}
                            aria-label={t("common.wishlist")}
                            onClick={() => toggleWishlist(m)}
                          >
                            <Heart size={15} fill={wishlisted ? "currentColor" : "none"} />
                          </button>
                        </div>
                        <div className="product-card-body">
                          <span className="product-card-cat">
                            {translateCategory(m.category, t)}
                          </span>
                          <Link to={`/product/${m.id}`} className="product-card-title">
                            {m.product_name}
                          </Link>
                          <span className="product-card-seller">
                            {t("common.by")} {m.seller_name}
                          </span>
                          <div className="product-card-footer">
                            <span className="price-tag">
                              ₹{Number(m.price).toLocaleString("en-IN")}
                            </span>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => addToCart(m, 1)}
                            >
                              {t("common.addToBag")}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <CameraScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onCaptureFile={handleScannerCaptured}
      />
    </div>
  );
}

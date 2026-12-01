import { useEffect, useState } from "react";
import { Download, ImagePlus, Sparkles, Upload } from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";

export default function PhotoStudioPanel({ products = [], onPhotoAttached }) {
  const { notify } = useStore();
  const [styles, setStyles] = useState([]);
  const [externalConfigured, setExternalConfigured] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState("premium_studio");
  const [removeBg, setRemoveBg] = useState(true);
  const [enhanceLighting, setEnhanceLighting] = useState(true);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localPreview, setLocalPreview] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [targetProductId, setTargetProductId] = useState(products[0]?.id ? String(products[0].id) : "");
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getPhotoStyles()
      .then((res) => {
        setStyles(res.styles || []);
        setExternalConfigured(Boolean(res.external_ai_configured));
      })
      .catch(() => {});
    api
      .getPhotoHistory()
      .then((res) => setHistory(res.history || []))
      .catch(() => {});
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setLocalPreview(URL.createObjectURL(file));
    setResult(null);
  };

  const handleEnhance = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      notify("Please select a product photograph first.", "error");
      return;
    }
    const fd = new FormData();
    fd.append("image", selectedFile);
    fd.append("background_style", selectedStyle);
    fd.append("remove_bg", String(removeBg));
    fd.append("enhance_lighting", String(enhanceLighting));
    if (targetProductId) fd.append("product_id", targetProductId);

    try {
      setProcessing(true);
      const res = await api.enhanceProductPhoto(fd);
      setResult(res);
      const hist = await api.getPhotoHistory();
      setHistory(hist.history || []);
      notify(`Studio photo created with ${res.background_label}.`);
    } catch (err) {
      notify(err.message || "Could not enhance image.", "error");
    } finally {
      setProcessing(false);
    }
  };

  const handleAttachToProduct = async () => {
    if (!result?.enhanced_path || !targetProductId) {
      notify("Choose a product to save this photo to.", "error");
      return;
    }
    try {
      setSaving(true);
      await api.attachEnhancedPhoto({
        product_id: Number(targetProductId),
        enhanced_url: result.enhanced_path,
        history_id: result.history_id,
      });
      notify("Enhanced image saved to your product gallery!");
      if (onPhotoAttached) onPhotoAttached();
    } catch (err) {
      notify(err.message || "Could not attach photo.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div className="panel">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Sparkles size={16} color="#B77C78" />
          <span className="eyebrow">AI Product Photo Studio</span>
        </div>
        <h2 className="serif" style={{ fontSize: "1.95rem", marginBottom: 8 }}>
          Studio Lighting & Clean Backgrounds
        </h2>
        <p style={{ color: "var(--charcoal-soft)", fontSize: "0.92rem", marginBottom: 18 }}>
          Upload any home-clicked photo to remove clutter, brighten lighting, and place your actual
          product on a clean backdrop—preserving its true colour, texture, and shape.
        </p>

        <div className="notice-banner" style={{ marginBottom: 20 }}>
          <strong>Processing Mode:</strong>{" "}
          {externalConfigured
            ? "External background-removal API configured."
            : "Local OpenCV GrabCut & Studio Lighting Engine (no external paid image-editing API key configured)."}
        </div>

        <form onSubmit={handleEnhance} style={{ display: "grid", gap: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>1. Upload Product Photograph</label>
              <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer", justifyContent: "flex-start" }}>
                <Upload size={14} /> {selectedFile ? selectedFile.name : "Choose JPG / PNG / WebP"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              </label>
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label>2. Background Style</label>
              <select
                className="select"
                value={selectedStyle}
                onChange={(e) => setSelectedStyle(e.target.value)}
              >
                {styles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.9rem" }}>
              <input
                type="checkbox"
                checked={removeBg}
                onChange={(e) => setRemoveBg(e.target.checked)}
              />
              Remove & Replace Background
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.9rem" }}>
              <input
                type="checkbox"
                checked={enhanceLighting}
                onChange={(e) => setEnhanceLighting(e.target.checked)}
              />
              Improve Brightness & Clarity
            </label>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={processing || !selectedFile}>
              <Sparkles size={15} /> {processing ? "Processing Studio Image..." : "Generate Studio Photo"}
            </button>
          </div>
        </form>
      </div>

      {/* Before & After Preview */}
      {(localPreview || result) && (
        <div className="panel">
          <h3 className="serif" style={{ fontSize: "1.65rem", marginBottom: 16 }}>
            Before & After Preview
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
            <div>
              <span className="eyebrow" style={{ marginBottom: 8 }}>Original Photo</span>
              <div style={{ aspectRatio: "1/1", background: "var(--beige)", border: "1px solid var(--border)", overflow: "hidden" }}>
                <img
                  src={result?.original_url || localPreview}
                  alt="Original product"
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              </div>
            </div>

            <div>
              <span className="eyebrow" style={{ marginBottom: 8 }}>
                Enhanced ({result?.background_label || "Pending"})
              </span>
              <div style={{ aspectRatio: "1/1", background: "var(--beige)", border: "1px solid var(--border)", overflow: "hidden", display: "grid", placeItems: "center" }}>
                {result?.enhanced_url ? (
                  <img
                    src={result.enhanced_url}
                    alt="Enhanced studio output"
                    style={{ width: "100%", height: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <span style={{ color: "var(--charcoal-soft)", fontSize: "0.88rem" }}>
                    Click Generate Studio Photo to preview
                  </span>
                )}
              </div>
            </div>
          </div>

          {result?.enhanced_url && (
            <div style={{ marginTop: 20, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
              <a
                href={result.enhanced_url}
                download={result.filename || "shetrade-studio.jpg"}
                className="btn btn-secondary btn-sm"
              >
                <Download size={14} /> Download Enhanced Image
              </a>

              {products.length > 0 && (
                <>
                  <select
                    className="select"
                    style={{ width: "auto", minWidth: 220 }}
                    value={targetProductId}
                    onChange={(e) => setTargetProductId(e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.product_name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saving}
                    onClick={handleAttachToProduct}
                  >
                    <ImagePlus size={14} /> {saving ? "Saving..." : "Save to Product Gallery"}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="panel">
          <h3 className="serif" style={{ fontSize: "1.5rem", marginBottom: 14 }}>
            Recent Studio Enhancements
          </h3>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {history.slice(0, 6).map((h) => (
              <div key={h.id} style={{ width: 112 }}>
                <img
                  src={h.enhanced_url}
                  alt={h.background_style}
                  style={{ width: 112, height: 112, objectFit: "cover", border: "1px solid var(--border)" }}
                />
                <span style={{ fontSize: "0.72rem", color: "var(--charcoal-soft)", display: "block", marginTop: 4 }}>
                  {h.background_style.replace(/_/g, " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

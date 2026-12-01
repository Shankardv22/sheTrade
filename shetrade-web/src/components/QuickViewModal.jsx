import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useStore } from "../hooks/useStore";

function QuickViewContent({ product, onClose, addToCart }) {
  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const navigate = useNavigate();

  const images = product.images?.length
    ? product.images
    : [product.image || "/images/fallback-product.svg"];

  const outOfStock = Number(product.stock) <= 0;

  return (
    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="icon-action"
        aria-label="Close quick view"
        onClick={onClose}
        style={{
          position: "absolute",
          top: 14,
          right: 14,
          zIndex: 4,
          background: "var(--white)",
          border: "1px solid var(--border)",
          borderRadius: "50%",
          width: 36,
          height: 36,
          justifyContent: "center",
        }}
      >
        <X size={18} />
      </button>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        }}
      >
        <div style={{ position: "relative", background: "var(--beige)", aspectRatio: "1/1" }}>
          <img
            src={images[imgIdx]}
            alt={product.product_name}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            onError={(e) => {
              e.currentTarget.src = "/images/fallback-product.svg";
            }}
          />
          {images.length > 1 && (
            <>
              <button
                type="button"
                className="gallery-arrow prev"
                onClick={() => setImgIdx((i) => (i - 1 + images.length) % images.length)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="gallery-arrow next"
                onClick={() => setImgIdx((i) => (i + 1) % images.length)}
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
        </div>

        <div style={{ padding: 32, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 18 }}>
          <div>
            <span className="eyebrow">{product.category}</span>
            <h2 className="serif" style={{ fontSize: "2.1rem", marginTop: 8 }}>
              {product.product_name}
            </h2>
            <p style={{ fontSize: "1.2rem", fontWeight: 600, margin: "12px 0" }}>
              ₹{Number(product.price).toLocaleString("en-IN")}
            </p>
            <p style={{ color: "var(--charcoal-soft)", fontSize: "0.94rem" }}>
              {product.description}
            </p>
            <p style={{ fontSize: "0.84rem", color: "var(--charcoal-soft)", marginTop: 12 }}>
              Crafted by <strong>{product.seller_name}</strong> ·{" "}
              {outOfStock ? "Out of stock" : `${product.stock} in stock`}
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {!outOfStock && (
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div className="qty-control">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                    −
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    addToCart(product, qty);
                    onClose();
                  }}
                >
                  Add to Bag
                </button>
              </div>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-full"
              onClick={() => {
                const id = product.id;
                onClose();
                navigate(`/product/${id}`);
              }}
            >
              View Full Product Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickViewModal() {
  const { quickViewProduct, setQuickViewProduct, addToCart } = useStore();
  if (!quickViewProduct) return null;

  return (
    <div className="modal-backdrop" onClick={() => setQuickViewProduct(null)}>
      <QuickViewContent
        key={quickViewProduct.id}
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        addToCart={addToCart}
      />
    </div>
  );
}

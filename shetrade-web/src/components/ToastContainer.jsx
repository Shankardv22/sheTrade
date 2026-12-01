import { useStore } from "../hooks/useStore";

export default function ToastContainer() {
  const { toasts } = useStore();
  if (!toasts.length) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item ${toast.type === "error" ? "error" : ""}`}>
          {toast.message}
        </div>
      ))}
    </div>
  );
}

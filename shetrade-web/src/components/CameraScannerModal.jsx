import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function CameraScannerModal({ isOpen, onClose, onCaptureFile }) {
  const { t } = useTranslation();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState("environment");
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState("");
  const [capturedBlob, setCapturedBlob] = useState(null);

  const releaseMediaTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    releaseMediaTracks();
    setCameraReady(false);
  }, [releaseMediaTracks]);

  const startStream = useCallback(
    async (mode) => {
      stopTracks();
      setCameraError("");
      setCapturedUrl("");
      setCapturedBlob(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(t("camera.unsupported"));
        return;
      }

      try {
        let stream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 960 } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch (err) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(t("camera.permissionDenied"));
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError(t("camera.noCamera"));
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setCameraError(t("camera.cameraBusy"));
        } else {
          setCameraError(err?.message || t("camera.noCamera"));
        }
      }
    },
    [stopTracks, t]
  );

  useEffect(() => {
    if (!isOpen) {
      releaseMediaTracks();
      return;
    }
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) startStream(facingMode);
    });
    return () => {
      cancelled = true;
      releaseMediaTracks();
    };
  }, [isOpen, facingMode, startStream, releaseMediaTracks]);

  const handleClose = () => {
    stopTracks();
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedUrl("");
    setCapturedBlob(null);
    onClose();
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleCapture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraReady) return;

    const w = video.videoWidth || 800;
    const h = video.videoHeight || 600;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopTracks();
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedUrl(url);
      },
      "image/jpeg",
      0.92
    );
  };

  const handleRetake = () => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    startStream(facingMode);
  };

  const handleConfirm = () => {
    if (!capturedBlob) return;
    const file = new File([capturedBlob], `camera-scan-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });
    stopTracks();
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    onCaptureFile(file);
  };

  if (!isOpen) return null;

  return (
    <div
      className="scanner-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t("camera.title")}
      onClick={handleClose}
    >
      <div className="scanner-modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <span className="eyebrow">{t("nav.scanProduct")}</span>
            <h3 style={{ fontSize: "1.45rem", marginTop: 4 }}>{t("camera.title")}</h3>
            <p style={{ margin: "6px 0 0", fontSize: "0.86rem", color: "var(--charcoal-soft)" }}>
              {t("camera.subtitle")}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            aria-label={t("common.close")}
          >
            <X size={18} />
          </button>
        </div>

        <div className="scanner-video-frame">
          {capturedUrl ? (
            <img src={capturedUrl} alt={t("camera.title")} />
          ) : cameraError ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--ivory)" }}>
              <p style={{ margin: "0 0 12px", fontSize: "0.92rem" }}>{cameraError}</p>
            </div>
          ) : (
            <video ref={videoRef} playsInline muted autoPlay />
          )}
          <canvas ref={canvasRef} style={{ display: "none" }} />
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            justifyContent: "space-between",
            marginTop: 16,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            {!capturedUrl && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleSwitchCamera}
                disabled={Boolean(cameraError)}
              >
                <RefreshCw size={15} /> {t("camera.switchCamera")}
              </button>
            )}

            {capturedUrl && (
              <button type="button" className="btn btn-outline" onClick={handleRetake}>
                <RotateCcw size={15} /> {t("camera.retake")}
              </button>
            )}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={handleClose}>
              {t("common.cancel")}
            </button>

            {!capturedUrl ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleCapture}
                disabled={!cameraReady || Boolean(cameraError)}
              >
                <Camera size={15} /> {t("camera.capturePhoto")}
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleConfirm}>
                <Search size={15} /> {t("camera.usePhoto")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

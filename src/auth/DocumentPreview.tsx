import { useState } from "react";

export function DocumentPreview({ url, alt }: { url: string; alt: string }) {
  const [angle, rotate] = useState(0);
  const [zoom, setZoom] = useState(1);
  return (
    <>
      <div className="preview-tools">
        <button
          onClick={() => setZoom(Math.max(1, zoom - 0.5))}
          disabled={zoom <= 1}
        >
          Zoom out
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom(Math.min(3, zoom + 0.5))}
          disabled={zoom >= 3}
        >
          Zoom in
        </button>
        <button onClick={() => rotate((angle + 90) % 360)}>
          Rotate 90°
        </button>
      </div>
      <div
        className="review-image"
        role="region"
        tabIndex={0}
        aria-label="Scrollable identity document"
      >
        <div
          style={{
            width: zoom * 100 + "%",
            aspectRatio: "1",
            display: "grid",
            placeItems: "center",
          }}
        >
          <img
            src={url}
            alt={alt}
            style={{ transform: "rotate(" + angle + "deg)" }}
          />
        </div>
      </div>
    </>
  );
}

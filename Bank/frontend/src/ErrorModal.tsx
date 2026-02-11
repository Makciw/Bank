import React from "react";

export default function ErrorModal({ message, onClose }: { message: string; onClose: () => void }) {
  if (!message) return null;
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        zIndex: 9999,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 520,
          width: "100%",
          background: "white",
          borderRadius: 12,
          border: "1px solid #eee",
          padding: 16,
          boxShadow: "0 10px 30px rgba(0,0,0,0.2)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Ошибка</h3>
          <button onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p style={{ whiteSpace: "pre-wrap" }}>{message}</p>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button onClick={onClose}>Ок</button>
        </div>
      </div>
    </div>
  );
}

export function LoadingCards() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="glass-card"
          style={{ padding: "24px", opacity: 1 - i * 0.15 }}
        >
          <div style={{ display: "flex", gap: "16px", alignItems: "flex-start" }}>
            <div style={{ flex: 1 }}>
              <div className="shimmer" style={{ height: "18px", width: "60%", marginBottom: "12px" }} />
              <div style={{ display: "flex", gap: "16px" }}>
                <div className="shimmer" style={{ height: "13px", width: "120px" }} />
                <div className="shimmer" style={{ height: "13px", width: "80px" }} />
                <div className="shimmer" style={{ height: "13px", width: "140px" }} />
              </div>
            </div>
            <div className="shimmer" style={{ height: "32px", width: "80px", borderRadius: "8px" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

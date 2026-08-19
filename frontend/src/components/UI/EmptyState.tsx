interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
}

export function EmptyState({ icon = "📭", title, description }: EmptyStateProps) {
  return (
    <div
      className="glass-card animate-in"
      style={{
        padding: "64px 32px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <div
        style={{
          fontSize: "48px",
          marginBottom: "20px",
          filter: "drop-shadow(0 0 16px rgba(99,102,241,0.3))",
        }}
      >
        {icon}
      </div>
      <h3 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text-primary)", marginBottom: "8px" }}>
        {title}
      </h3>
      <p style={{ fontSize: "14px", color: "var(--text-secondary)", maxWidth: "400px", lineHeight: 1.6 }}>
        {description}
      </p>
    </div>
  );
}

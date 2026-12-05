interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className={compact ? "brand-lockup brand-lockup--compact" : "brand-lockup"}>
      <span className="brand-symbol" aria-hidden="true" style={{ padding: 2, overflow: "hidden" }}>
        <img
          src="/branding/rr_logo.png"
          alt="RR"
          style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
        />
      </span>
      {!compact && (
        <span className="brand-wordmark">
          <span className="brand-name" style={{ letterSpacing: "0.04em", fontWeight: 800 }}>RR</span>
          <span className="brand-subtitle">ADMIN CONTROL CENTER</span>
        </span>
      )}
    </div>
  );
}

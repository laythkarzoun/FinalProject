import { BrandLogo } from "./BrandLogo";

export function LoadingSpinner({ size = "md", label = "Loading..." }) {
  return (
    <span role="status" aria-live="polite" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <span className={`spinner spinner--${size}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function FullScreenLoader({ message = "Loading workspace..." }) {
  return (
    <div className="fullscreen-loader" role="status" aria-live="polite">
      <BrandLogo />
      <span className="spinner spinner--lg" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

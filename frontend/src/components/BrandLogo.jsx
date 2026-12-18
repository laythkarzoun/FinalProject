import { Check } from "lucide-react";

export function BrandLogo({ compact = false, showTagline = false }) {
  return (
    <div className="brand">
      <span
        className={`brand-mark${compact ? " brand-mark--sm" : ""}`}
        aria-hidden="true"
      >
        <Check size={compact ? 18 : 22} strokeWidth={3} />
      </span>
      <span className="brand-text">
        <span className="brand-name">
          {compact ? "STM" : "Student Task Manager"}
        </span>
        {showTagline && (
          <span className="brand-tagline">Student Productivity Workspace</span>
        )}
      </span>
    </div>
  );
}

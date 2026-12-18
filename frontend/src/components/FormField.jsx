import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function FormField({
  id,
  label,
  required = false,
  optional = false,
  error,
  hint,
  type = "text",
  as = "input",
  children,
  className = "",
  ...inputProps
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = as === "input" && type === "password";
  const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;
  const errorId = error ? `${id}-error` : undefined;
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`field ${className}`.trim()}>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
          {required && (
            <span className="field-required" aria-hidden="true">
              *
            </span>
          )}
          {optional && <span className="field-optional">(Optional)</span>}
        </label>
      )}

      {as === "textarea" ? (
        <textarea
          id={id}
          className={`field-textarea${error ? " field-textarea--error" : ""}`}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
      ) : as === "select" ? (
        <select
          id={id}
          className={`field-select${error ? " field-select--error" : ""}`}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          {...inputProps}
        >
          {children}
        </select>
      ) : (
        <div className="field-control-wrap">
          <input
            id={id}
            type={resolvedType}
            className={`field-input${isPassword ? " field-input--with-action" : ""}${
              error ? " field-input--error" : ""
            }`}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy}
            {...inputProps}
          />
          {isPassword && (
            <button
              type="button"
              className="field-action-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          )}
        </div>
      )}

      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
      {hint && !error && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

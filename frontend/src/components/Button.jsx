export function Button({
  children,
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  ...rest
}) {
  const classes = [
    "btn",
    `btn--${variant}`,
    size !== "md" ? `btn--${size}` : "",
    fullWidth ? "btn--full" : "",
    className
  ]
    .filter(Boolean)
    .join(" ");

  const isLightSpinner =
    variant === "primary" || variant === "navy" || variant === "danger";

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && (
        <span
          className={`spinner spinner--sm${isLightSpinner ? " spinner--light" : ""}`}
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

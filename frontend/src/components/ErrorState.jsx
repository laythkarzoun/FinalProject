import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "./Button";

export function ErrorState({
  title = "Unable to load data",
  message = "Something went wrong while fetching your information. Please try again.",
  onRetry,
  action
}) {
  return (
    <div className="state-card" role="alert">
      <div className="state-icon state-icon--error" aria-hidden="true">
        <AlertTriangle size={26} />
      </div>
      <h3 className="state-title">{title}</h3>
      <p className="state-message">{message}</p>
      <div className="state-actions">
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            <RotateCw size={16} aria-hidden="true" />
            Try Again
          </Button>
        )}
        {action}
      </div>
    </div>
  );
}

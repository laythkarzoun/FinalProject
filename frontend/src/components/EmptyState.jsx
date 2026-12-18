import { ClipboardList } from "lucide-react";

export function EmptyState({
  icon,
  title = "No tasks yet",
  message = "Start organizing your academic work by creating your first task.",
  action,
  compact = false
}) {
  return (
    <div className={`state-card${compact ? " state-card--compact" : ""}`}>
      <div className="state-icon" aria-hidden="true">
        {icon || <ClipboardList size={26} />}
      </div>
      <h3 className="state-title">{title}</h3>
      <p className="state-message">{message}</p>
      {action && <div className="state-actions">{action}</div>}
    </div>
  );
}

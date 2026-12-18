import { useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "./Button";

export function ConfirmModal({
  isOpen,
  title = "Delete Task?",
  taskName,
  message = "This action permanently removes this task from your workspace and cannot be undone.",
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  isLoading = false,
  onConfirm,
  onCancel
}) {
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    cancelBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape" && !isLoading) {
        onCancel();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isLoading) {
          onCancel();
        }
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-message"
      >
        <div className="modal-header">
          <div className="modal-icon-danger" aria-hidden="true">
            <Trash2 size={22} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 id="confirm-modal-title" className="modal-title">
              {title}
            </h2>
            {taskName && <div className="modal-task-name">{taskName}</div>}
            <p id="confirm-modal-message" className="modal-message">
              {message}
            </p>
          </div>
        </div>

        <div className="modal-actions">
          <Button
            ref={cancelBtnRef}
            variant="secondary"
            onClick={onCancel}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
            loading={isLoading}
          >
            {isLoading ? "Deleting..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

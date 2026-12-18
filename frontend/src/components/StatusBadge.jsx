export function StatusBadge({ status, overdue = false }) {
  if (status === "completed") {
    return (
      <span className="badge badge--completed">
        <span className="badge-dot" aria-hidden="true" />
        Completed
      </span>
    );
  }

  if (overdue) {
    return (
      <span className="badge badge--overdue">
        <span className="badge-dot" aria-hidden="true" />
        Overdue
      </span>
    );
  }

  return (
    <span className="badge badge--pending">
      <span className="badge-dot" aria-hidden="true" />
      Pending
    </span>
  );
}

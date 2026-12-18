export function DashboardSkeleton() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }} aria-busy="true" aria-label="Loading dashboard">
      <div className="skeleton-card" style={{ height: 112 }}>
        <div className="skeleton-line" style={{ width: "32%" }} />
        <div className="skeleton-line" style={{ width: "55%", height: 22 }} />
      </div>
      <div className="stats-grid">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="skeleton-card">
            <div className="skeleton-line" style={{ width: "55%" }} />
            <div className="skeleton-line" style={{ width: "38%", height: 28 }} />
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="skeleton-card" style={{ minHeight: 240 }}>
          <div className="skeleton-line" style={{ width: "42%", height: 18 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 44 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 44 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 44 }} />
        </div>
        <div className="skeleton-card" style={{ minHeight: 240 }}>
          <div className="skeleton-line" style={{ width: "48%", height: 18 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 110 }} />
        </div>
      </div>
    </div>
  );
}

export function TaskListSkeleton({ rows = 4 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} aria-busy="true" aria-label="Loading tasks">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="skeleton-card">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
            <div className="skeleton-line" style={{ width: "46%", height: 18 }} />
            <div className="skeleton-line" style={{ width: 92, height: 22 }} />
          </div>
          <div className="skeleton-line" style={{ width: "28%" }} />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="narrow-container">
      <div className="skeleton-card" style={{ gap: 18 }} aria-busy="true" aria-label="Loading task details">
        <div className="skeleton-line" style={{ width: "60%", height: 26 }} />
        <div className="skeleton-line" style={{ width: "30%" }} />
        <div className="skeleton-line" style={{ width: "100%", height: 86 }} />
        <div className="detail-meta-grid">
          <div className="skeleton-line" style={{ height: 64 }} />
          <div className="skeleton-line" style={{ height: 64 }} />
          <div className="skeleton-line" style={{ height: 64 }} />
        </div>
      </div>
    </div>
  );
}

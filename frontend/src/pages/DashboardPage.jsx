import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ListChecks,
  ListTodo,
  Plus,
  TrendingUp
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { getDashboardData } from "../services/dashboardService";
import { DashboardSkeleton } from "../components/SkeletonCards";
import { ErrorState } from "../components/ErrorState";
import { EmptyState } from "../components/EmptyState";
import { StatusBadge } from "../components/StatusBadge";
import { formatUtcDate, getCurrentUtcDateString, isDueToday } from "../utils/date";
import { formatCompletionRate, getFirstName } from "../utils/format";

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const triggerReload = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadDashboard() {
      setIsLoading(true);
      setError("");
      try {
        const result = await getDashboardData({ signal: controller.signal });
        if (active) {
          setData(result);
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
        if (active) {
          setError(err?.message || "Failed to load dashboard data.");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey, user?.id]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load your dashboard"
        message={error}
        onRetry={triggerReload}
      />
    );
  }

  const summary = data?.summary || {
    totalTasks: 0,
    pendingTasks: 0,
    completedTasks: 0,
    completionRate: 0
  };
  const referenceDate = data?.referenceDate || getCurrentUtcDateString();
  const upcomingTasks = Array.isArray(data?.upcomingTasks)
    ? data.upcomingTasks
    : [];

  const clampedRate = Math.min(Math.max(Number(summary.completionRate) || 0, 0), 100);
  const ringRadius = 48;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - clampedRate / 100);

  return (
    <>
      <section className="welcome-banner" aria-label="Welcome summary">
        <div>
          <span className="welcome-date">
            <Calendar size={15} aria-hidden="true" />
            <span>{formatUtcDate(referenceDate, { long: true })} (UTC)</span>
          </span>
          <h2>Welcome back, {getFirstName(user?.name)}</h2>
          <p className="welcome-subtitle">
            {summary.totalTasks === 0
              ? "Your workspace is ready. Add your first academic task to start tracking progress."
              : summary.pendingTasks === 0
                ? "All caught up! Every task in your workspace is completed."
                : `You have ${summary.pendingTasks} pending ${
                    summary.pendingTasks === 1 ? "task" : "tasks"
                  } across your courses.`}
          </p>
        </div>

        <Link to="/tasks/new" className="btn btn--primary btn--lg">
          <Plus size={18} aria-hidden="true" />
          <span>Add New Task</span>
        </Link>
      </section>

      <section className="stats-grid" aria-label="Task statistics">
        <article className="stat-card">
          <div>
            <div className="stat-label">Total Tasks</div>
            <div className="stat-value">{summary.totalTasks}</div>
          </div>
          <span className="stat-icon stat-icon--navy" aria-hidden="true">
            <ListTodo size={22} />
          </span>
        </article>

        <article className="stat-card">
          <div>
            <div className="stat-label">Pending Tasks</div>
            <div className="stat-value">{summary.pendingTasks}</div>
          </div>
          <span className="stat-icon stat-icon--warning" aria-hidden="true">
            <Clock size={22} />
          </span>
        </article>

        <article className="stat-card">
          <div>
            <div className="stat-label">Completed Tasks</div>
            <div className="stat-value">{summary.completedTasks}</div>
          </div>
          <span className="stat-icon stat-icon--success" aria-hidden="true">
            <CheckCircle2 size={22} />
          </span>
        </article>

        <article className="stat-card">
          <div>
            <div className="stat-label">Completion Rate</div>
            <div className="stat-value">
              {formatCompletionRate(summary.completionRate)}
            </div>
          </div>
          <span className="stat-icon stat-icon--turquoise" aria-hidden="true">
            <TrendingUp size={22} />
          </span>
        </article>
      </section>

      <div className="dashboard-grid">
        <section className="card" aria-label="Upcoming deadlines">
          <div className="card-header">
            <div>
              <h3 className="card-title">Upcoming Deadlines</h3>
              <p className="card-subtitle">
                Closest 5 pending tasks due on or after{" "}
                {formatUtcDate(referenceDate)}
              </p>
            </div>
            <Link to="/tasks" className="btn btn--ghost btn--sm">
              <span>All Tasks</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          {summary.totalTasks === 0 ? (
            <div className="card-body">
              <EmptyState
                compact
                title="No tasks yet"
                message="Start organizing your academic work by creating your first task."
                action={
                  <Link to="/tasks/new" className="btn btn--primary">
                    <Plus size={16} aria-hidden="true" />
                    <span>Create Your First Task</span>
                  </Link>
                }
              />
            </div>
          ) : upcomingTasks.length === 0 ? (
            <div className="card-body">
              <EmptyState
                compact
                icon={<CalendarClock size={24} />}
                title="No upcoming deadlines"
                message="You have no pending tasks scheduled for today or upcoming dates."
                action={
                  <Link to="/tasks" className="btn btn--secondary btn--sm">
                    View All Tasks
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="upcoming-list">
              {upcomingTasks.map((task) => {
                const dueToday = isDueToday(
                  task.due_date,
                  task.status,
                  referenceDate
                );
                return (
                  <article key={task.id} className="upcoming-item">
                    <div className="upcoming-item-info">
                      <Link
                        to={`/tasks/${task.id}`}
                        className="upcoming-item-title"
                      >
                        {task.title}
                      </Link>
                      <div className="upcoming-item-meta">
                        <span className="badge badge--course">
                          {task.course}
                        </span>
                        <span className="upcoming-item-date">
                          <Calendar size={13} aria-hidden="true" />
                          <span>
                            {formatUtcDate(task.due_date)}
                            {dueToday ? " · Today" : ""}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="upcoming-item-actions">
                      <StatusBadge status={task.status} />
                      <Link
                        to={`/tasks/${task.id}`}
                        className="btn btn--secondary btn--sm"
                      >
                        View Details
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="dashboard-side-stack">
          <section className="card" aria-label="Progress overview">
            <div className="card-header">
              <div>
                <h3 className="card-title">Academic Progress</h3>
                <p className="card-subtitle">
                  Real-time completion across your workspace
                </p>
              </div>
            </div>
            <div className="card-body">
              <div className="progress-panel">
                <div
                  className="progress-ring-wrap"
                  role="img"
                  aria-label={`Completion rate ${formatCompletionRate(clampedRate)}`}
                >
                  <svg
                    width="120"
                    height="120"
                    viewBox="0 0 120 120"
                    className="progress-ring-svg"
                  >
                    <circle
                      cx="60"
                      cy="60"
                      r={ringRadius}
                      className="progress-ring-bg"
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r={ringRadius}
                      className="progress-ring-fill"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <div className="progress-ring-center">
                    <span className="progress-ring-percent">
                      {formatCompletionRate(clampedRate)}
                    </span>
                    <span className="progress-ring-caption">Done</span>
                  </div>
                </div>

                <div className="progress-details">
                  <h3>
                    {summary.completedTasks} of {summary.totalTasks} completed
                  </h3>
                  <p>
                    {summary.totalTasks === 0
                      ? "Create tasks to start measuring completion momentum."
                      : `${summary.pendingTasks} remaining to finish your current workload.`}
                  </p>
                  <div
                    className="progress-bar-track"
                    role="progressbar"
                    aria-valuenow={Math.round(clampedRate)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Task completion progress"
                  >
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${clampedRate}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="card" aria-label="Quick actions">
            <div className="card-header">
              <div>
                <h3 className="card-title">Quick Actions</h3>
                <p className="card-subtitle">Jump directly to common views</p>
              </div>
            </div>
            <div className="card-body">
              <div className="quick-actions-grid">
                <Link to="/tasks/new" className="quick-action-tile">
                  <span className="quick-action-icon" aria-hidden="true">
                    <Plus size={18} />
                  </span>
                  <span className="quick-action-label">Create New Task</span>
                </Link>

                <Link to="/tasks" className="quick-action-tile">
                  <span className="quick-action-icon" aria-hidden="true">
                    <ListTodo size={18} />
                  </span>
                  <span className="quick-action-label">View All Tasks</span>
                </Link>

                <Link
                  to="/tasks?status=pending"
                  className="quick-action-tile"
                >
                  <span className="quick-action-icon" aria-hidden="true">
                    <Clock size={18} />
                  </span>
                  <span className="quick-action-label">View Pending Tasks</span>
                </Link>

                <Link
                  to="/tasks?status=completed"
                  className="quick-action-tile"
                >
                  <span className="quick-action-icon" aria-hidden="true">
                    <ClipboardCheck size={18} />
                  </span>
                  <span className="quick-action-label">
                    View Completed Tasks
                  </span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>

      {summary.totalTasks > 0 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: "0.82rem",
            color: "var(--color-slate)"
          }}
        >
          <ListChecks size={15} aria-hidden="true" />
          <span>
            Dashboard metrics are computed live from your SQLite database using
            UTC reference date {referenceDate}.
          </span>
        </div>
      )}
    </>
  );
}

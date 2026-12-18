import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Pencil,
  RotateCcw,
  Trash2
} from "lucide-react";
import {
  deleteTask,
  getTaskById,
  updateTaskStatus
} from "../services/taskService";
import { useToast } from "../hooks/useToast";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { DetailSkeleton } from "../components/SkeletonCards";
import { ErrorState } from "../components/ErrorState";
import { ConfirmModal } from "../components/ConfirmModal";
import {
  formatUtcDate,
  formatUtcTimestamp,
  getCurrentUtcDateString,
  isTaskOverdue
} from "../utils/date";

export function TaskDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const triggerReload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadTask() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await getTaskById(id, { signal: controller.signal });
        if (active) {
          setTask(result.task);
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
        if (active) {
          setLoadError({
            status: err?.status || 0,
            message: err?.message || "Failed to load task details."
          });
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadTask();

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, reloadTick]);

  async function handleToggleStatus() {
    if (!task || isUpdatingStatus) return;
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    setIsUpdatingStatus(true);

    try {
      const result = await updateTaskStatus(task.id, nextStatus);
      setTask(result.task);
      toast.success(
        nextStatus === "completed"
          ? "Task marked as completed."
          : "Task marked as pending."
      );
    } catch (err) {
      toast.error(err?.message || "Failed to update task status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleConfirmDelete() {
    if (!task || isDeleting) return;
    setIsDeleting(true);

    try {
      await deleteTask(task.id);
      toast.success(`Deleted "${task.title}".`);
      navigate("/tasks", { replace: true });
    } catch (err) {
      toast.error(err?.message || "Failed to delete task.");
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (loadError) {
    const isNotFound = loadError.status === 404 || loadError.status === 400;
    return (
      <div className="narrow-container">
        <Link to="/tasks" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to Tasks</span>
        </Link>
        <ErrorState
          title={isNotFound ? "Task not found" : "Could not load task details"}
          message={
            isNotFound
              ? "This task does not exist or belongs to another account."
              : loadError.message
          }
          onRetry={isNotFound ? undefined : triggerReload}
          action={
            <Link to="/tasks" className="btn btn--primary">
              Back to My Tasks
            </Link>
          }
        />
      </div>
    );
  }

  const todayUtc = getCurrentUtcDateString();
  const overdue = isTaskOverdue(task.due_date, task.status, todayUtc);
  const isCompleted = task.status === "completed";

  return (
    <div className="narrow-container">
      <Link to="/tasks" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to Tasks</span>
      </Link>

      <article className="card">
        <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div className="detail-header">
            <div style={{ minWidth: 0, flex: 1 }}>
              <h2 className="detail-title">{task.title}</h2>
              <div className="detail-badges">
                <span className="badge badge--course">{task.course}</span>
                <StatusBadge status={task.status} overdue={overdue} />
              </div>
            </div>
          </div>

          <div>
            <div
              className="detail-meta-label"
              style={{ marginBottom: 8 }}
            >
              Description
            </div>
            <div className="detail-description-box">
              {task.description ? (
                task.description
              ) : (
                <span className="detail-description-empty">
                  No additional description provided for this task.
                </span>
              )}
            </div>
          </div>

          <div className="detail-meta-grid">
            <div className="detail-meta-item">
              <div className="detail-meta-label">
                <Calendar size={14} aria-hidden="true" />
                <span>Due Date</span>
              </div>
              <div
                className={`detail-meta-value${
                  overdue ? " task-date-cell--overdue" : ""
                }`}
              >
                {formatUtcDate(task.due_date)}
                {overdue ? " (Overdue)" : ""}
              </div>
            </div>

            <div className="detail-meta-item">
              <div className="detail-meta-label">
                <Clock size={14} aria-hidden="true" />
                <span>Created Date</span>
              </div>
              <div className="detail-meta-value">
                {formatUtcTimestamp(task.created_at)}
              </div>
            </div>

            <div className="detail-meta-item">
              <div className="detail-meta-label">
                <History size={14} aria-hidden="true" />
                <span>Last Updated</span>
              </div>
              <div className="detail-meta-value">
                {formatUtcTimestamp(task.updated_at)}
              </div>
            </div>
          </div>

          <div className="detail-action-bar">
            <Button
              variant={isCompleted ? "secondary" : "primary"}
              loading={isUpdatingStatus}
              onClick={handleToggleStatus}
            >
              {isCompleted ? (
                <>
                  <RotateCcw size={16} aria-hidden="true" />
                  <span>Mark as Pending</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Mark as Completed</span>
                </>
              )}
            </Button>

            <Link to={`/tasks/${task.id}/edit`} className="btn btn--secondary">
              <Pencil size={16} aria-hidden="true" />
              <span>Edit Task</span>
            </Link>

            <Button
              variant="danger-soft"
              onClick={() => setIsDeleteModalOpen(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>Delete Task</span>
            </Button>

            <Link
              to="/tasks"
              className="btn btn--ghost"
              style={{ marginLeft: "auto" }}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Tasks</span>
            </Link>
          </div>
        </div>
      </article>

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        title="Delete Task?"
        taskName={task.title}
        message="Are you sure you want to permanently delete this task? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isLoading={isDeleting}
        onCancel={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

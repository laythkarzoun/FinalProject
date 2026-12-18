import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Eye,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
  X
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { useDebounce } from "../hooks/useDebounce";
import {
  deleteTask,
  listTasks,
  updateTaskStatus
} from "../services/taskService";
import { Button } from "../components/Button";
import { StatusBadge } from "../components/StatusBadge";
import { TaskListSkeleton } from "../components/SkeletonCards";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { ConfirmModal } from "../components/ConfirmModal";
import {
  formatUtcDate,
  getCurrentUtcDateString,
  isTaskOverdue
} from "../utils/date";

const VALID_STATUS_FILTERS = new Set(["all", "pending", "completed"]);

function normalizeStatusParam(raw) {
  if (typeof raw === "string" && VALID_STATUS_FILTERS.has(raw.toLowerCase())) {
    return raw.toLowerCase();
  }
  return "all";
}

export function TasksPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlStatus = normalizeStatusParam(searchParams.get("status"));
  const initialSearch = searchParams.get("search") || "";

  const [searchInput, setSearchInput] = useState(initialSearch);
  const debouncedSearch = useDebounce(searchInput, 280);

  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [togglingId, setTogglingId] = useState(null);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const requestSeqRef = useRef(0);
  const todayUtc = getCurrentUtcDateString();

  const triggerReload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  function handleStatusChange(nextStatus) {
    const nextParams = new URLSearchParams(searchParams);
    if (nextStatus === "all") {
      nextParams.delete("status");
    } else {
      nextParams.set("status", nextStatus);
    }
    setSearchParams(nextParams, { replace: true });
  }

  function handleClearFilters() {
    setSearchInput("");
    setSearchParams({}, { replace: true });
  }

  useEffect(() => {
    const controller = new AbortController();
    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;

    async function fetchUserTasks() {
      if (!user?.id) {
        setTasks([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError("");

      try {
        const result = await listTasks({
          search: debouncedSearch,
          status: urlStatus,
          signal: controller.signal
        });

        if (requestSeqRef.current === requestId) {
          setTasks(Array.isArray(result?.tasks) ? result.tasks : []);
        }
      } catch (err) {
        if (err && err.name === "AbortError") return;
        if (requestSeqRef.current === requestId) {
          setError(err?.message || "Failed to load your tasks.");
        }
      } finally {
        if (requestSeqRef.current === requestId) {
          setIsLoading(false);
        }
      }
    }

    fetchUserTasks();

    return () => {
      controller.abort();
    };
  }, [debouncedSearch, urlStatus, reloadTick, user?.id]);

  async function handleToggleStatus(task) {
    if (togglingId !== null) return;
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    setTogglingId(task.id);

    try {
      const result = await updateTaskStatus(task.id, nextStatus);
      const updated = result.task;

      setTasks((prev) => {
        if (urlStatus !== "all" && updated.status !== urlStatus) {
          return prev.filter((item) => item.id !== task.id);
        }
        return prev.map((item) => (item.id === task.id ? updated : item));
      });

      toast.success(
        nextStatus === "completed"
          ? "Task marked as completed."
          : "Task moved back to pending."
      );
    } catch (err) {
      toast.error(err?.message || "Could not update task status.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!taskToDelete || isDeleting) return;
    setIsDeleting(true);

    try {
      await deleteTask(taskToDelete.id);
      setTasks((prev) => prev.filter((item) => item.id !== taskToDelete.id));
      toast.success(`Deleted "${taskToDelete.title}".`);
      setTaskToDelete(null);
    } catch (err) {
      toast.error(err?.message || "Could not delete task.");
    } finally {
      setIsDeleting(false);
    }
  }

  const hasActiveFilters =
    urlStatus !== "all" || debouncedSearch.trim().length > 0;

  return (
    <>
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">My Tasks</h2>
          <p className="page-subheading">
            Search, filter, and manage all your coursework tasks in one place.
          </p>
        </div>

        <Link to="/tasks/new" className="btn btn--primary">
          <Plus size={18} aria-hidden="true" />
          <span>Add Task</span>
        </Link>
      </div>

      <section className="tasks-toolbar" aria-label="Search and filter tasks">
        <div className="search-box">
          <span className="field-leading-icon" aria-hidden="true">
            <Search size={17} />
          </span>
          <label htmlFor="task-search-input" className="sr-only">
            Search tasks by title
          </label>
          <input
            id="task-search-input"
            type="search"
            className={`field-input field-input--with-icon${
              searchInput ? " field-input--with-action" : ""
            }`}
            placeholder="Search tasks by title..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          {searchInput && (
            <button
              type="button"
              className="field-action-btn"
              aria-label="Clear search"
              onClick={() => setSearchInput("")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="filter-group" role="tablist" aria-label="Filter by status">
          {[
            { value: "all", label: "All Tasks" },
            { value: "pending", label: "Pending" },
            { value: "completed", label: "Completed" }
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={urlStatus === tab.value}
              className={`filter-tab${
                urlStatus === tab.value ? " filter-tab--active" : ""
              }`}
              onClick={() => handleStatusChange(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {!isLoading && !error && (
        <div className="tasks-meta-bar">
          <span>
            Showing <strong>{tasks.length}</strong>{" "}
            {tasks.length === 1 ? "task" : "tasks"}
            {urlStatus !== "all" ? ` (${urlStatus})` : ""}
            {debouncedSearch.trim()
              ? ` matching "${debouncedSearch.trim()}"`
              : ""}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleClearFilters}
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <TaskListSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          title="Could not load tasks"
          message={error}
          onRetry={triggerReload}
        />
      ) : tasks.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={<SearchX size={26} />}
            title="No matching tasks"
            message="No tasks matched your current search or status filter. Try adjusting or clearing your filters."
            action={
              <Button variant="secondary" onClick={handleClearFilters}>
                Clear Filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No tasks yet"
            message="Start organizing your academic work by creating your first task."
            action={
              <Link to="/tasks/new" className="btn btn--primary">
                <Plus size={16} aria-hidden="true" />
                <span>Create Your First Task</span>
              </Link>
            }
          />
        )
      ) : (
        <>
          <div className="tasks-table-wrap">
            <table className="tasks-table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Course</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(
                    task.due_date,
                    task.status,
                    todayUtc
                  );
                  const isBusy = togglingId === task.id;
                  const isCompleted = task.status === "completed";

                  return (
                    <tr key={task.id}>
                      <td className="task-title-cell">
                        <Link
                          to={`/tasks/${task.id}`}
                          className={`task-title-link${
                            isCompleted ? " task-title-link--completed" : ""
                          }`}
                        >
                          {task.title}
                        </Link>
                        {task.description && (
                          <div className="task-desc-preview">
                            {task.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge badge--course">
                          {task.course}
                        </span>
                      </td>
                      <td
                        className={`task-date-cell${
                          overdue ? " task-date-cell--overdue" : ""
                        }`}
                      >
                        {formatUtcDate(task.due_date)}
                      </td>
                      <td>
                        <StatusBadge status={task.status} overdue={overdue} />
                      </td>
                      <td className="td-actions">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title={
                              isCompleted
                                ? "Mark as Pending"
                                : "Mark as Completed"
                            }
                            aria-label={
                              isCompleted
                                ? `Mark ${task.title} as pending`
                                : `Mark ${task.title} as completed`
                            }
                            disabled={isBusy}
                            onClick={() => handleToggleStatus(task)}
                          >
                            {isCompleted ? (
                              <CheckCircle2 size={18} color="#16a34a" />
                            ) : (
                              <Circle size={18} />
                            )}
                          </button>

                          <Link
                            to={`/tasks/${task.id}`}
                            className="icon-btn"
                            title="View Details"
                            aria-label={`View details for ${task.title}`}
                          >
                            <Eye size={17} />
                          </Link>

                          <Link
                            to={`/tasks/${task.id}/edit`}
                            className="icon-btn"
                            title="Edit Task"
                            aria-label={`Edit ${task.title}`}
                          >
                            <Pencil size={17} />
                          </Link>

                          <button
                            type="button"
                            className="icon-btn icon-btn--danger"
                            title="Delete Task"
                            aria-label={`Delete ${task.title}`}
                            onClick={() => setTaskToDelete(task)}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="tasks-cards-list">
            {tasks.map((task) => {
              const overdue = isTaskOverdue(task.due_date, task.status, todayUtc);
              const isBusy = togglingId === task.id;
              const isCompleted = task.status === "completed";

              return (
                <article key={task.id} className="task-card">
                  <div className="task-card-top">
                    <Link
                      to={`/tasks/${task.id}`}
                      className={`task-card-title${
                        isCompleted ? " task-title-link--completed" : ""
                      }`}
                    >
                      {task.title}
                    </Link>
                    <StatusBadge status={task.status} overdue={overdue} />
                  </div>

                  <div className="task-card-meta">
                    <span className="badge badge--course">{task.course}</span>
                    <span
                      className={overdue ? "task-date-cell--overdue" : ""}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5
                      }}
                    >
                      <Calendar size={14} aria-hidden="true" />
                      <span>{formatUtcDate(task.due_date)}</span>
                    </span>
                  </div>

                  <div className="task-card-actions">
                    <Button
                      size="sm"
                      variant={isCompleted ? "secondary" : "success-soft"}
                      loading={isBusy}
                      onClick={() => handleToggleStatus(task)}
                    >
                      {isCompleted ? "Mark Pending" : "Mark Completed"}
                    </Button>

                    <Link
                      to={`/tasks/${task.id}`}
                      className="btn btn--secondary btn--sm"
                    >
                      View
                    </Link>

                    <Link
                      to={`/tasks/${task.id}/edit`}
                      className="btn btn--secondary btn--sm"
                    >
                      Edit
                    </Link>

                    <Button
                      size="sm"
                      variant="danger-soft"
                      onClick={() => setTaskToDelete(task)}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Delete Task?"
        taskName={taskToDelete?.title}
        message="Are you sure you want to permanently delete this task? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isLoading={isDeleting}
        onCancel={() => setTaskToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}

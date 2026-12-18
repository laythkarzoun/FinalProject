import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { TaskForm } from "../components/TaskForm";
import { DetailSkeleton } from "../components/SkeletonCards";
import { ErrorState } from "../components/ErrorState";
import { getTaskById, updateTask } from "../services/taskService";
import { useToast } from "../hooks/useToast";

export function EditTaskPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [serverErrors, setServerErrors] = useState([]);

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
            message: err?.message || "Failed to load task."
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

  async function handleSave(values) {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setServerError("");
    setServerErrors([]);

    try {
      await updateTask(id, values);
      toast.success("Task updated successfully!");
      navigate(`/tasks/${id}`, { replace: true });
    } catch (err) {
      setServerError(err?.message || "Failed to save changes.");
      setServerErrors(Array.isArray(err?.errors) ? err.errors : []);
    } finally {
      setIsSubmitting(false);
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
          title={isNotFound ? "Task not found" : "Could not load task"}
          message={
            isNotFound
              ? "This task does not exist or is not accessible from your account."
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

  return (
    <div className="narrow-container">
      <Link to={`/tasks/${id}`} className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to Task Details</span>
      </Link>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Edit Task</h2>
            <p className="card-subtitle">
              Update task details, due date, or completion status.
            </p>
          </div>
        </div>

        <div className="card-body">
          <TaskForm
            key={task.id}
            initialValues={task}
            submitLabel="Save Changes"
            submittingLabel="Saving Changes..."
            isSubmitting={isSubmitting}
            serverError={serverError}
            serverErrors={serverErrors}
            onSubmit={handleSave}
            onCancel={() => navigate(`/tasks/${id}`)}
          />
        </div>
      </div>
    </div>
  );
}

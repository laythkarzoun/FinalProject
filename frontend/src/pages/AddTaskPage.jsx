import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { TaskForm } from "../components/TaskForm";
import { createTask } from "../services/taskService";
import { useToast } from "../hooks/useToast";

export function AddTaskPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [serverErrors, setServerErrors] = useState([]);

  async function handleCreateTask(values) {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setServerError("");
    setServerErrors([]);

    try {
      await createTask(values);
      toast.success("Task created successfully!");
      navigate("/tasks", { replace: true });
    } catch (err) {
      setServerError(err?.message || "Failed to create task. Please try again.");
      setServerErrors(Array.isArray(err?.errors) ? err.errors : []);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="narrow-container">
      <Link to="/tasks" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to Tasks</span>
      </Link>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Add New Task</h2>
            <p className="card-subtitle">
              Create a coursework task with its course, deadline, and notes.
            </p>
          </div>
        </div>

        <div className="card-body">
          <TaskForm
            submitLabel="Create Task"
            submittingLabel="Creating Task..."
            isSubmitting={isSubmitting}
            serverError={serverError}
            serverErrors={serverErrors}
            onSubmit={handleCreateTask}
            onCancel={() => navigate("/tasks")}
          />
        </div>
      </div>
    </div>
  );
}

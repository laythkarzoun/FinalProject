import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { FormField } from "./FormField";
import { Button } from "./Button";
import { validateTaskForm } from "../utils/validators";

export function TaskForm({
  initialValues,
  submitLabel = "Create Task",
  submittingLabel = "Saving...",
  isSubmitting = false,
  serverError = null,
  serverErrors = [],
  onSubmit,
  onCancel
}) {
  const [values, setValues] = useState({
    title: initialValues?.title ?? "",
    course: initialValues?.course ?? "",
    due_date: initialValues?.due_date ?? "",
    description: initialValues?.description ?? "",
    status: initialValues?.status ?? "pending"
  });
  const [fieldErrors, setFieldErrors] = useState({});

  function handleChange(field) {
    return (event) => {
      const nextValue = event.target.value;
      setValues((prev) => ({ ...prev, [field]: nextValue }));
      if (fieldErrors[field]) {
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      }
    };
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const errors = validateTaskForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    onSubmit(values);
  }

  return (
    <form className="form-stack" onSubmit={handleFormSubmit} noValidate>
      {(serverError || serverErrors.length > 0) && (
        <div className="alert alert--error" role="alert">
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>{serverError || "Please review the highlighted fields."}</strong>
            {serverErrors.length > 0 && (
              <ul className="alert-list">
                {serverErrors.map((errMsg, index) => (
                  <li key={`${errMsg}-${index}`}>{errMsg}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <FormField
        id="task-title"
        label="Task Title"
        required
        placeholder="e.g., Database Normalization Assignment"
        maxLength={150}
        value={values.title}
        onChange={handleChange("title")}
        error={fieldErrors.title}
        disabled={isSubmitting}
      />

      <div className="form-grid-2">
        <FormField
          id="task-course"
          label="Course"
          required
          placeholder="e.g., CS301 — Database Systems"
          maxLength={100}
          value={values.course}
          onChange={handleChange("course")}
          error={fieldErrors.course}
          disabled={isSubmitting}
        />

        <FormField
          id="task-due-date"
          label="Due Date"
          required
          type="date"
          value={values.due_date}
          onChange={handleChange("due_date")}
          error={fieldErrors.due_date}
          hint="Format: YYYY-MM-DD (UTC)"
          disabled={isSubmitting}
        />
      </div>

      <FormField
        id="task-status"
        label="Status"
        as="select"
        value={values.status}
        onChange={handleChange("status")}
        error={fieldErrors.status}
        disabled={isSubmitting}
      >
        <option value="pending">Pending</option>
        <option value="completed">Completed</option>
      </FormField>

      <FormField
        id="task-description"
        label="Description"
        optional
        as="textarea"
        placeholder="Add requirements, chapters to review, submission notes, or links..."
        maxLength={2000}
        value={values.description}
        onChange={handleChange("description")}
        error={fieldErrors.description}
        hint={`${values.description.trim().length} / 2000 characters`}
        disabled={isSubmitting}
      />

      <div className="form-actions">
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={isSubmitting}>
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

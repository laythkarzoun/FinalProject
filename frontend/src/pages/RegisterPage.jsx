import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckSquare,
  FolderKanban,
  ShieldCheck
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { FormField } from "../components/FormField";
import { Button } from "../components/Button";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { validateRegisterForm } from "../utils/validators";

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: ""
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [serverErrors, setServerErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Create Account — Student Task Manager";
  }, []);

  function handleChange(field) {
    return (event) => {
      const value = event.target.value;
      setForm((prev) => ({ ...prev, [field]: value }));
      if (fieldErrors[field]) {
        setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      }
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setServerError("");
    setServerErrors([]);

    const errors = validateRegisterForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const normalizedEmail = form.email.trim();
      await register({
        name: form.name.trim(),
        email: normalizedEmail,
        password: form.password
      });

      toast.success("Account created! Sign in to open your workspace.");
      navigate("/login", {
        replace: true,
        state: {
          registeredEmail: normalizedEmail,
          registeredMessage:
            "Your account has been created successfully. Please sign in to continue."
        }
      });
    } catch (err) {
      setServerError(
        err?.message || "Unable to create your account. Please try again."
      );
      setServerErrors(Array.isArray(err?.errors) ? err.errors : []);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-showcase" aria-label="Workspace benefits">
        <BrandLogo showTagline />

        <div className="auth-showcase-body">
          <span className="auth-eyebrow">Student Productivity Workspace</span>
          <h1>Build calm, structured study habits from day one.</h1>
          <p className="auth-showcase-desc">
            Create your free student account to manage assignments by course,
            filter pending work, and monitor your semester momentum.
          </p>

          <ul className="auth-feature-list">
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <FolderKanban size={16} />
              </span>
              <span>Track every course task with clear due dates and notes</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <CheckSquare size={16} />
              </span>
              <span>One-click status toggles from Pending to Completed</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <ShieldCheck size={16} />
              </span>
              <span>Isolated per-student storage with secure sessions</span>
            </li>
          </ul>
        </div>

        <p className="auth-showcase-footer">
          Student Task Manager &middot; Your academic work, neatly organized
        </p>
      </section>

      <main className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-card-logo">
            <BrandLogo />
          </div>

          <div className="auth-card-header">
            <h2>Create Account</h2>
            <p>Set up your Student Task Manager workspace in seconds.</p>
          </div>

          {serverError && (
            <div
              className="alert alert--error"
              role="alert"
              style={{ marginBottom: 18 }}
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div>
                <strong>{serverError}</strong>
                {serverErrors.length > 0 && (
                  <ul className="alert-list">
                    {serverErrors.map((msg, idx) => (
                      <li key={`${msg}-${idx}`}>{msg}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <FormField
              id="register-name"
              label="Full Name"
              required
              autoComplete="name"
              placeholder="e.g., Sara Ahmed"
              value={form.name}
              onChange={handleChange("name")}
              error={fieldErrors.name}
              disabled={isSubmitting}
            />

            <FormField
              id="register-email"
              label="Email Address"
              required
              type="email"
              autoComplete="email"
              placeholder="student@university.edu"
              value={form.email}
              onChange={handleChange("email")}
              error={fieldErrors.email}
              disabled={isSubmitting}
            />

            <FormField
              id="register-password"
              label="Password"
              required
              type="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              hint="Minimum 8 characters, including at least one letter and one number."
              value={form.password}
              onChange={handleChange("password")}
              error={fieldErrors.password}
              disabled={isSubmitting}
            />

            <FormField
              id="register-confirm-password"
              label="Confirm Password"
              required
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={handleChange("confirmPassword")}
              error={fieldErrors.confirmPassword}
              disabled={isSubmitting}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
            >
              {isSubmitting ? "Creating Account..." : "Create Account"}
            </Button>
          </form>

          <div className="auth-card-footer">
            Already have an account?
            <Link to="/login" className="auth-link">
              Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

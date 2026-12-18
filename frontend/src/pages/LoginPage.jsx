import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ShieldCheck
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { FormField } from "../components/FormField";
import { Button } from "../components/Button";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { validateLoginForm } from "../utils/validators";

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const registeredEmail = location.state?.registeredEmail || "";
  const registeredMessage = location.state?.registeredMessage || "";
  const redirectPath = location.state?.from || "/dashboard";

  const [email, setEmail] = useState(registeredEmail);
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [serverErrors, setServerErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Sign In — Student Task Manager";
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setServerError("");
    setServerErrors([]);

    const errors = validateLoginForm({ email, password });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      toast.success("Welcome back! Signed in successfully.");
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setServerError(err?.message || "Unable to sign in. Please try again.");
      setServerErrors(Array.isArray(err?.errors) ? err.errors : []);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-showcase" aria-label="Workspace highlights">
        <BrandLogo showTagline />

        <div className="auth-showcase-body">
          <span className="auth-eyebrow">Student Productivity Workspace</span>
          <h1>Stay ahead of every assignment, lab, and deadline.</h1>
          <p className="auth-showcase-desc">
            Organize your courses, track completion progress in real time, and
            keep your upcoming academic schedule focused in one calm workspace.
          </p>

          <ul className="auth-feature-list">
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <CalendarClock size={16} />
              </span>
              <span>Prioritized upcoming deadlines sorted chronologically</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <BarChart3 size={16} />
              </span>
              <span>Live dashboard metrics and visual completion tracking</span>
            </li>
            <li className="auth-feature-item">
              <span className="auth-feature-icon" aria-hidden="true">
                <ShieldCheck size={16} />
              </span>
              <span>Private, session-protected academic workspace</span>
            </li>
          </ul>
        </div>

        <p className="auth-showcase-footer">
          Student Task Manager &middot; Built for focused academic execution
        </p>
      </section>

      <main className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-card-logo">
            <BrandLogo />
          </div>

          <div className="auth-card-header">
            <h2>Welcome Back</h2>
            <p>Sign in to access your tasks and academic dashboard.</p>
          </div>

          {registeredMessage && (
            <div
              className="alert alert--success"
              role="status"
              style={{ marginBottom: 18 }}
            >
              <CheckCircle2
                size={18}
                aria-hidden="true"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <span>{registeredMessage}</span>
            </div>
          )}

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
              id="login-email"
              label="Email Address"
              required
              type="email"
              autoComplete="email"
              placeholder="student@university.edu"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              error={fieldErrors.email}
              disabled={isSubmitting}
            />

            <FormField
              id="login-password"
              label="Password"
              required
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              error={fieldErrors.password}
              disabled={isSubmitting}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
            >
              {isSubmitting ? "Signing In..." : "Sign In"}
            </Button>
          </form>

          <div className="auth-card-footer">
            New to Student Task Manager?
            <Link to="/register" className="auth-link">
              Create Account
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

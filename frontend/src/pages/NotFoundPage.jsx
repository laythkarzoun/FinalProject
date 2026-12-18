import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Home } from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../hooks/useAuth";

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    document.title = "Page Not Found — Student Task Manager";
  }, []);

  return (
    <main className="not-found-page">
      <div className="not-found-card">
        <BrandLogo />
        <div className="not-found-code" aria-hidden="true">
          404
        </div>
        <h1 className="page-heading" style={{ fontSize: "1.35rem" }}>
          Page Not Found
        </h1>
        <p className="state-message">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="state-actions">
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="btn btn--primary">
                <Home size={16} aria-hidden="true" />
                <span>Go to Dashboard</span>
              </Link>
              <Link to="/tasks" className="btn btn--secondary">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>My Tasks</span>
              </Link>
            </>
          ) : (
            <Link to="/login" className="btn btn--primary">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Sign In</span>
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}

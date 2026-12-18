import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  PlusCircle,
  X
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { getUserInitials } from "../utils/format";

function resolvePageTitle(pathname) {
  if (pathname === "/dashboard") return "Dashboard";
  if (pathname === "/tasks") return "My Tasks";
  if (pathname === "/tasks/new") return "Add Task";
  if (/^\/tasks\/[^/]+\/edit$/.test(pathname)) return "Edit Task";
  if (/^\/tasks\/[^/]+$/.test(pathname)) return "Task Details";
  return "Student Task Manager";
}

export function AppLayout() {
  const { user, logout, isLoggingOut } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const pageTitle = resolvePageTitle(location.pathname);
  const initials = getUserInitials(user?.name);

  useEffect(() => {
    document.title = `${pageTitle} — Student Task Manager`;
  }, [pageTitle]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        setIsDrawerOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleLogout() {
    setIsMenuOpen(false);
    setIsDrawerOpen(false);
    try {
      await logout();
      toast.success("You have been signed out.");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err?.message || "Failed to sign out. Please try again.");
    }
  }

  function closeDrawer() {
    setIsDrawerOpen(false);
  }

  return (
    <div className="workspace-shell">
      <div
        className={`sidebar-backdrop${isDrawerOpen ? " sidebar-backdrop--visible" : ""}`}
        aria-hidden="true"
        onClick={closeDrawer}
      />

      <aside
        className={`sidebar${isDrawerOpen ? " sidebar--open" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top">
          <NavLink to="/dashboard" onClick={closeDrawer}>
            <BrandLogo compact={false} />
          </NavLink>
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={closeDrawer}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <span className="sidebar-section-label">Workspace</span>

          <NavLink
            to="/dashboard"
            onClick={closeDrawer}
            className={({ isActive }) =>
              `sidebar-link${isActive ? " sidebar-link--active" : ""}`
            }
          >
            <LayoutDashboard size={19} aria-hidden="true" />
            <span>Dashboard</span>
          </NavLink>

          <NavLink
            to="/tasks"
            end
            onClick={closeDrawer}
            className={({ isActive }) =>
              `sidebar-link${isActive ? " sidebar-link--active" : ""}`
            }
          >
            <ListTodo size={19} aria-hidden="true" />
            <span>My Tasks</span>
          </NavLink>

          <NavLink
            to="/tasks/new"
            onClick={closeDrawer}
            className={({ isActive }) =>
              `sidebar-link${isActive ? " sidebar-link--active" : ""}`
            }
          >
            <PlusCircle size={19} aria-hidden="true" />
            <span>Add Task</span>
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="sidebar-logout-btn"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <LogOut size={18} aria-hidden="true" />
            <span>{isLoggingOut ? "Signing out..." : "Logout"}</span>
          </button>
        </div>
      </aside>

      <div className="workspace-main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle-btn"
              aria-label="Open navigation menu"
              aria-expanded={isDrawerOpen}
              onClick={() => setIsDrawerOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="topbar-title-group">
              <span className="topbar-mobile-brand">STM</span>
              <h1 className="topbar-title">{pageTitle}</h1>
            </div>
          </div>

          <div className="account-menu" ref={menuRef}>
            <button
              type="button"
              className="account-trigger"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((prev) => !prev)}
            >
              <span className="avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="account-user-name">{user?.name}</span>
              <ChevronDown size={16} color="#64748b" aria-hidden="true" />
            </button>

            {isMenuOpen && (
              <div className="account-dropdown" role="menu">
                <div className="account-dropdown-header">
                  <div className="account-dropdown-name">{user?.name}</div>
                  <div className="account-dropdown-email">{user?.email}</div>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  className="account-dropdown-item"
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigate("/dashboard");
                  }}
                >
                  <LayoutDashboard size={16} aria-hidden="true" />
                  <span>Dashboard</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="account-dropdown-item"
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigate("/tasks/new");
                  }}
                >
                  <PlusCircle size={16} aria-hidden="true" />
                  <span>Add New Task</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="account-dropdown-item account-dropdown-item--danger"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="workspace-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

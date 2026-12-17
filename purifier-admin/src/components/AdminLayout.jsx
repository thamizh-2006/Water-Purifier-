import { NavLink, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";

function Icon({ name, size = 20 }) {
  const paths = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
    orders: <><path d="M6 6h12l1 14H5L6 6Z" /><path d="M9 6V4h6v2M9 11h6M9 15h6" /></>,
    dealers: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2" /><path d="M3 20c.5-4 2.5-6 6-6s5.5 2 6 6M15 14c3.5 0 5.5 1.7 6 5" /></>,
    services: <><path d="M14.5 6.5 17 4l3 3-2.5 2.5M4 20l8.5-8.5" /><path d="m13 7 4 4M3 7l4-4 3 3-4 4-3-3ZM7 13l4 4" /></>,
    products: <><path d="M4 8l8-4 8 4-8 4-8-4Z" /><path d="M4 8v8l8 4 8-4V8M12 12v8" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    chevronLeft: <><path d="m14 6-6 6 6 6" /></>,
    chevronRight: <><path d="m10 6 6 6-6 6" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" /><path d="M10 21h4" /></>,
    moon: <><path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5Z" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" /></>,
    logout: <><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" /></>,
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

const links = [
  { to: "/", label: "Dashboard", icon: "dashboard" },
  { to: "/orders", label: "Orders", icon: "orders" },
  { to: "/dealers", label: "Dealers", icon: "dealers" },
  { to: "/services", label: "Service desk", icon: "services" },
  { to: "/products", label: "Products", icon: "products" },
];

export default function AdminLayout() {
  const { profile, logout } = useAuth();
  const [theme, setTheme] = useState(() => localStorage.getItem("pureflow-admin-theme") || "light");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("pureflow-admin-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("pureflow-admin-sidebar", collapsed ? "closed" : "open");
  }, [collapsed]);

  const toggleTheme = () => setTheme((current) => current === "dark" ? "light" : "dark");

  return (
    <div className={`admin-shell ${collapsed ? "sidebar-collapsed" : ""} ${mobileOpen ? "sidebar-mobile-open" : ""}`}>
      {mobileOpen ? <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMobileOpen(false)} /> : null}
      <aside
        className="sidebar"
        aria-label="Sidebar"
        onMouseEnter={() => {
          if (window.matchMedia("(min-width: 901px)").matches) setCollapsed(false);
        }}
      >
        <NavLink className="sidebar-brand" to="/" aria-label="PureFlow dashboard">
          <span className="brand-mark small" aria-hidden="true"><span /></span>
          <span className="brand-copy">
            <strong>PureFlow</strong>
            <small>Admin panel</small>
          </span>
        </NavLink>
        <button
          type="button"
          className="sidebar-close"
          onClick={() => {
            setCollapsed(true);
            setMobileOpen(false);
          }}
          aria-label="Close sidebar"
          title="Close sidebar"
        >
          <Icon name="chevronLeft" size={18} />
        </button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
              onClick={() => setMobileOpen(false)}
            >
              <span className="nav-icon" aria-hidden="true"><Icon name={link.icon} /></span>
              <span className="nav-label">{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="avatar" aria-hidden="true">
            {(profile?.name || "A").charAt(0).toUpperCase()}
          </div>
          <div className="user-copy">
            <strong>{profile?.name || "Admin"}</strong>
            <small>Administrator</small>
          </div>
          <button type="button" className="logout-button" onClick={logout} title="Logout">
            <Icon name="logout" size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="icon-button menu-button" onClick={() => setMobileOpen(true)} aria-label="Open sidebar">
            <Icon name="menu" />
          </button>
          <button type="button" className="icon-button reopen-button" onClick={() => setCollapsed(false)} aria-label="Open sidebar" title="Open sidebar">
            <Icon name="chevronRight" />
          </button>
          <div className="topbar-actions">
            <div className="notification-wrap">
              <button
                type="button"
                className="icon-button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Icon name="bell" size={18} />
                <span className="notification-dot" />
              </button>
              {notificationsOpen ? (
                <div className="notification-menu" role="dialog" aria-label="Notifications">
                  <div className="notification-header">
                    <strong>Notifications</strong>
                    <span>Live</span>
                  </div>
                  <button type="button" onClick={() => setNotificationsOpen(false)}>
                    <span className="notice-dot blue" />
                    <span><strong>Admin panel updated</strong><small>Fresh data is connected</small></span>
                  </button>
                  <button type="button" onClick={() => setNotificationsOpen(false)}>
                    <span className="notice-dot gold" />
                    <span><strong>Check dealer requests</strong><small>Review pending approvals</small></span>
                  </button>
                </div>
              ) : null}
            </div>
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
              <span className="theme-toggle-icon"><Icon name={theme === "dark" ? "sun" : "moon"} size={17} /></span>
              <span className="theme-toggle-label">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
          </div>
        </header>
        <Outlet />
      </main>
    </div>
  );
}

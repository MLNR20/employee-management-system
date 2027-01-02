import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import icon from "../../pages/assets/icon.png";
import SidebarIcon from "../SidebarIcon";
import NotificationBell from "../NotificationBell";
import Breadcrumbs from "../Breadcrumbs";
import { useSidebarCollapse } from "../../hooks/useSidebarCollapse";
import { usePortalNotifications } from "../../hooks/usePortalNotifications";
import { useEmployeeAuth } from "../../context/EmployeeAuthContext";

const links = [
  { to: "/employee", label: "Home", icon: "home", end: true },
  { to: "/employee/profile", label: "Profile", icon: "idCard" },
  { to: "/employee/attendance", label: "Attendance", icon: "clock" },
  { to: "/employee/leave", label: "Leave", icon: "calendar" },
  { to: "/employee/equipment", label: "Equipment", icon: "box" },
  { to: "/employee/tickets", label: "HR Tickets", icon: "ticket" },
];

// Only for employees with direct reports.
const managerLink = { to: "/employee/leave-approval", label: "Leave Approval", icon: "checkCircle" };

const requisitionLink = { to: "/employee/manpower-requests", label: "Manpower Request", icon: "userPlus" };
// Only for HR and upper management.
const requisitionApprovalLink = { to: "/employee/manpower-approvals", label: "Manpower Approval", icon: "clipboardList" };

/**
 * The frame of every employee page: top bar and the left sidebar. On a desktop the top bar's button
 * collapses the sidebar to icons; on phones and small tablets it is hidden until the menu button opens
 * it over the page. Signing out clears the session,
 * and EmployeeProtectedRoute then sends the employee to /employee/login. `crumbs` is what follows Home
 * in the breadcrumbs (see Breadcrumbs).
 */
export default function PortalLayout({ crumbs = [], children }) {
  const { employee: me, logout: signOut } = useEmployeeAuth();
  // Only the first of their given names, so "Mary Jane" is greeted as "Mary".
  const firstName = me?.first_name?.trim().split(/\s+/)[0] ?? "";
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const { collapsed, toggle } = useSidebarCollapse();
  // Managers keep every link an employee has, so they file their own leave as before.
  const extra = [
    ...(me?.isManager ? [managerLink, requisitionLink] : []),
    ...(me?.isManpowerApprover ? [requisitionApprovalLink] : []),
  ];
  const shown = links.flatMap((link) => (link.to === "/employee/leave" ? [link, ...extra] : [link]));

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => event.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="portal-shell">
      <nav className="portal-topbar">
        <div className="portal-brand">
          <button
            type="button"
            className="portal-menu-button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="portal-sidebar"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <SidebarIcon name="menu" />
          </button>
          {/* Desktop only (index.css), like the administrator's: collapses the sidebar to icons. */}
          <button
            type="button"
            className="portal-collapse-button"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            aria-controls="portal-sidebar"
            onClick={toggle}
          >
            <SidebarIcon name="menu" />
          </button>
          <img src={icon} className="portal-logo" alt="Gallium31 logo" />
          <span className="portal-brand-name">Gallium31 Employee Portal</span>
        </div>
        <div className="portal-topbar-end">
          <NotificationBell useData={usePortalNotifications} allPath="/employee/notifications" />
          <Link to="/employee/profile" title="My profile" className="portal-user flex items-center gap-2 p-1 rounded-lg hover:bg-gray-100">
            <span aria-hidden="true" className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-800 text-white text-sm">
              {(firstName[0] || "?").toUpperCase()}
            </span>
            <span>{firstName}</span>
          </Link>
        </div>
      </nav>

      <div className="portal-body">
        {menuOpen && <div className="portal-backdrop" aria-hidden="true" onClick={closeMenu} />}
        <aside id="portal-sidebar" className={`portal-sidebar${menuOpen ? " portal-sidebar-open" : ""}`} aria-label="Employee navigation">
          <div>
            <p className="portal-nav-heading">Employee</p>
            <ul className="portal-nav">
              {shown.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    title={link.label}
                    onClick={closeMenu}
                    className={({ isActive }) => `portal-nav-link${isActive ? " portal-nav-link-active" : ""}`}
                  >
                    <SidebarIcon name={link.icon} />
                    <span className="portal-nav-label">{link.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
          <ul className="portal-logout-wrap">
            <li>
              <button type="button" onClick={signOut} title="Logout" className="portal-nav-link portal-logout">
                <SidebarIcon name="logout" />
                <span className="portal-nav-label">Logout</span>
              </button>
            </li>
          </ul>
        </aside>

        <main className="portal-main" aria-label="Employee portal">
          <Breadcrumbs items={[{ label: "Home", to: "/employee" }, ...crumbs]} />
          {children}
        </main>
      </div>
    </div>
  );
}

import { Link, NavLink, matchPath, useLocation } from "react-router-dom";
import { initFlowbite } from "flowbite";
import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useAccess } from "../hooks/useEntities";
import { resourceAccess } from "../domain/role/access";
import { resources } from "../resources";
import SidebarIcon, { resourceIcons } from "./SidebarIcon";

// Resources (see resources/index.js) are linked from what they say about themselves.
const resourceLink = (resource) => ({
  to: resource.basePath,
  label: resource.title,
  icon: resourceIcons[resource.key],
  permission: resourceAccess(resource).view, // only administrators holding it see the link
});

// Resources sharing a tabbed screen (resource.group) get one link between them, listed once.
const resourceLinks = (list) =>
  list
    .filter((resource) => !resource.group || resource.group.resources[0] === resource)
    .map((resource) =>
      resource.group
        ? {
            ...resourceLink(resource),
            label: resource.group.label ?? resource.group.title,
            tabs: resource.group.resources.map(resourceLink),
          }
        : resourceLink(resource)
    );

// Pages that are not resource lists, so they are described here.
const pages = {
  dashboard: { to: "/dashboard", label: "Dashboard", icon: "home", permission: "dashboard:view" },
  analytics: { to: "/analytics", label: "Analytics", icon: "chartBar", permission: "dashboard:view" },
  employees: { to: "/employees", label: "Employees", icon: "users", permission: "employees:view" },
  offboarding: { to: "/offboarding", label: "Offboarding", icon: "userMinus", permission: "employees:view" },
  tickets: { to: "/tickets", label: "HR Tickets", icon: "ticket", permission: "tickets:view" },
  manpower: { to: "/manpower-requisitions", label: "Manpower Requests", icon: "userPlus", permission: "employees:view" },
  "document-checklist": { to: "/documents/checklist", label: "Document Checklist", icon: "checkCircle", permission: "documents:view" },
  "shift-planner": { to: "/shift-planner", label: "Shift Planner", icon: "squares", permission: "shift-assignments:view" },
  payroll: { to: "/payroll", label: "Payroll", icon: "banknotes", permission: "salary-rates:view" },
  "inventory-ledger": { to: "/inventory-ledger", label: "Inventory Ledger", icon: "bookOpen", permission: "inventory:view" },
};

// The sidebar, top to bottom. Each name is a page above or a resource's key.
const layout = [
  { label: "Overview", keys: ["dashboard", "analytics"] },
  { label: "HR Desk", keys: ["hr-tasks", "tickets", "leave-requests", "leave-types", "leave-balances"] },
  { label: "People", keys: ["employees", "manpower", "document-checklist", "document-requirements", "offboarding"] },
  { label: "Time & Attendance", keys: ["attendance", "shift-planner", "work-shifts", "shift-assignments", "holidays"] },
  // Salary rates and deductions are HR only, like the payroll built from them.
  { label: "Payroll", keys: ["payroll", "salary-rates", "payroll-deductions", "tax-table"] },
  { label: "Company", keys: ["departments", "positions", "employment-types", "inventory", "inventory-ledger"] },
  { label: "Administration", keys: ["roles", "role-assignments", "audit-logs"] },
];

const resourceByKey = (key) => resources.find((resource) => resource.key === key);

export const sections = layout.map(({ label, keys }) => ({
  label,
  // In the order listed: a page stands for itself, a resource gets its own link or its group's.
  items: keys.flatMap((key) => (pages[key] ? [pages[key]] : resourceLinks([resourceByKey(key)].filter(Boolean)))),
}));

// Any resource not placed above still appears, under "More", so a new resource is never hidden.
const placed = new Set(layout.flatMap(({ keys }) => keys));
const unplaced = resources.filter((r) => !placed.has(r.key));
if (unplaced.length) sections.push({ label: "More", items: resourceLinks(unplaced) });

const SideBar=()=> {

  const { logout } = useAuth();

  // Links stay hidden until it is known the administrator holds their permission.
  const { can } = useAccess();
  const { pathname } = useLocation();
  // A tabbed screen's link leads to the first tab the administrator may see.
  const allowed = (item) => (item.tabs ?? [item]).find((tab) => can(tab.permission));
  // ...and stays highlighted on the other tabs and their add and edit pages.
  const onOtherTab = (item) => item.tabs?.some((tab) => matchPath({ path: tab.to, end: false }, pathname));
  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter(allowed).map((item) => ({ ...item, to: allowed(item).to })),
    }))
    .filter((section) => section.items.length > 0);

  // The sidebar is on every signed-in page, so it sets their light gray backdrop on <body>
  // (the login and landing pages never render it, so they keep their own backgrounds).
  useEffect(() => {
    document.body.classList.add("bg-gray-100");
    return () => document.body.classList.remove("bg-gray-100");
  }, []);

  useEffect(() => {
    initFlowbite();
    console.log("Flowbite dropdown reinitialized");
  }, []);

  return (
    <div>
    <button data-drawer-target="default-sidebar" data-drawer-toggle="default-sidebar" aria-controls="default-sidebar" type="button" className="inline-flex items-center p-2 mt-2 ml-3 text-sm text-gray-500 rounded-lg sm:hidden hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 dark:focus:ring-gray-600"><span className="sr-only">Open sidebar</span><svg className="w-6 h-6" aria-hidden="true" fill-rule="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path clip-rule="evenodd" fill-rule="evenodd" d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zm0 10.5a.75.75 0 01.75-.75h7.5a.75.75 0 010 1.5h-7.5a.75.75 0 01-.75-.75zM2 10a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 10z"></path></svg></button>
    <aside id="default-sidebar" className="app-sidebar fixed top-0 left-0 z-40 h-screen pt-20 transition-transform -translate-x-full bg-white border-r border-gray-200 sm:translate-x-0" aria-label="default-sidebar">
                    <div className="h-full px-3 pb-4 overflow-y-auto bg-white flex flex-col justify-between">
                        <div className="space-y-6">
                        {visibleSections.map((section) => (
                            <div key={section.label}>
                                <p className="sidebar-heading px-2 mb-2 text-xs font-semibold tracking-wider text-gray-400 uppercase">{section.label}</p>
                                <ul className="space-y-1 font-medium">
                                {section.items.map((item) => (
                                    <li key={item.to}>
                                        <NavLink
                                            to={item.to}
                                            title={item.label}
                                            // The page you are on keeps the same light gray as a hovered link.
                                            className={({ isActive }) =>
                                                `sidebar-link flex items-center p-2 rounded-lg hover:bg-gray-100 group ${isActive || onOtherTab(item) ? "bg-gray-100 text-gray-900" : "text-gray-500"}`
                                            }
                                        >
                                            <SidebarIcon name={item.icon} />
                                            <span className="sidebar-label flex-1 ms-3 whitespace-nowrap">{item.label}</span>
                                        </NavLink>
                                    </li>
                                ))}
                                </ul>
                            </div>
                        ))}
                        </div>
                        <ul className="pt-4 mt-4 border-t border-gray-200 font-medium">
                        <li>
                            <Link to="/login/" onClick={logout} title="Logout" className="sidebar-link flex items-center p-2 text-red-600 rounded-lg hover:bg-gray-100 group">
                                <SidebarIcon name="logout" />

                                <span className="sidebar-label flex-1 ms-3 whitespace-nowrap">Logout</span>

                            </Link>
                        </li>
                        </ul>
                    </div>
                </aside>
    </div>
  );
}

export default SideBar;

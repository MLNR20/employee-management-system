import { Link, NavLink, matchPath, useLocation } from "react-router-dom";
import { initFlowbite } from "flowbite";
import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useAccess } from "../hooks/useEntities";
import { resourceAccess } from "../domain/role/access";
import { resources } from "../resources";
import SidebarIcon, { resourceIcons } from "./SidebarIcon";

// Sidebar categories. Resources (see resources/index.js) are placed by key; any resource
// not listed here still appears, under "More", so a new resource is never hidden.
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

const sectionKeys = [
  { label: "Organization", keys: ["departments", "positions", "employment-types", "roles", "role-assignments"] },
  { label: "Leave Management", keys: ["leave-requests", "leave-types", "leave-balances"] },
  { label: "Time & Pay", keys: ["attendance", "salary-rates", "payroll-deductions"] },
  { label: "Assets", keys: ["inventory"] },
  { label: "Shift Management", keys: ["work-shifts", "shift-assignments", "holidays"] },
  { label: "Onboarding", keys: ["document-requirements"] },
  { label: "Administration", keys: ["audit-logs"] },
];

const sections = [
  {
    label: "Employees",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: "home", permission: "dashboard:view" },
      { to: "/analytics", label: "Analytics", icon: "chartBar", permission: "dashboard:view" },
      { to: "/employees", label: "Employees", icon: "users", permission: "employees:view" },
      { to: "/offboarding", label: "Offboarding", icon: "userMinus", permission: "employees:view" },
      { to: "/tickets", label: "HR Tickets", icon: "ticket", permission: "tickets:view" },
      { to: "/manpower-requisitions", label: "Manpower Requests", icon: "userPlus", permission: "employees:view" },
    ],
  },
  ...sectionKeys.map(({ label, keys }) => ({
    label,
    items: resourceLinks(keys.map((key) => resources.find((r) => r.key === key)).filter(Boolean)),
  })),
];

// Payroll is a page of its own (not a resource list), HR only like the salary rates it is built from.
const timeAndPay = sections.find((section) => section.label === "Time & Pay");
timeAndPay?.items.push({ to: "/payroll", label: "Payroll", icon: "banknotes", permission: "salary-rates:view" });

// The borrowing ledger is a page of its own, listed under the inventory it records.
const assets = sections.find((section) => section.label === "Assets");
assets?.items.push({ to: "/inventory-ledger", label: "Inventory Ledger", icon: "clipboardList", permission: "inventory:view" });

// The shift planner is a page of its own (not a resource list), so it leads the Shift Management section.
const shiftManagement = sections.find((section) => section.label === "Shift Management");
shiftManagement?.items.unshift({
  to: "/shift-planner",
  label: "Shift Planner",
  icon: "clock",
  permission: "shift-assignments:view",
});

// The per-employee document checklist is a page of its own, so it leads the Onboarding section.
const onboarding = sections.find((section) => section.label === "Onboarding");
onboarding?.items.unshift({
  to: "/documents/checklist",
  label: "Document Checklist",
  icon: "checkCircle",
  permission: "documents:view",
});

const placed = new Set(sectionKeys.flatMap(({ keys }) => keys));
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

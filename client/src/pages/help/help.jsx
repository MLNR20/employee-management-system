import { useState } from "react";
import { Link } from "react-router-dom";
import PageLayout from "../../components/PageLayout";
import SidebarIcon from "../../components/SidebarIcon";
import { useAccess } from "../../hooks/useEntities";

const linkClass = "font-semibold text-blue-700 hover:underline";
const TOPICS_PER_PAGE = 5;

// The words of an answer, links and all, so the search can match them.
const textOf = (node) => {
  if (Array.isArray(node)) return node.map(textOf).join("");
  return typeof node === "string" ? node : textOf(node?.props?.children ?? []);
};

/** Answers to the usual questions, for every signed-in administrator: a few to a page, with a search below them. */
export default function Help() {
  const { can } = useAccess();
  const [query, setQuery] = useState("");
  const [pageNumber, setPageNumber] = useState(0);
  // A page the reader may not open is named but not linked.
  const page = (to, label, permission) =>
    !permission || can(permission) ? (
      <Link to={to} className={linkClass}>
        {label}
      </Link>
    ) : (
      <strong>{label}</strong>
    );

  const topics = [
    {
      title: "Finding a page",
      body: <>Type in Search pages at the top of the screen and press Enter to open the first match, or open a section in the sidebar.</>,
    },
    {
      title: "Your password",
      body: <>Change it on {page("/profile", "My profile")}.</>,
    },
    {
      title: "Someone forgot their password",
      body: <>Set a new one for an administrator under {page("/administrators", "Administrators", "role-assignments:create")}.</>,
    },
    {
      title: "A page says No access, or is missing from the sidebar",
      body: <>Ask whoever manages {page("/role-assignments", "Role Assignments", "roles:view")} to give you a role that allows it.</>,
    },
    {
      title: "Adding an employee",
      body: <>Open {page("/employees", "Employees", "employees:view")} and choose Create Employee.</>,
    },
    {
      title: "Running payroll",
      body: (
        <>
          On {page("/payroll", "Payroll", "salary-rates:view")}, choose the period and choose Generate payroll. The figures
          are saved and stay as they are until generated again.
        </>
      ),
    },
    {
      title: "Adding a reminder to the dashboard",
      body: <>Add it under {page("/hr-tasks", "HR Tasks", "dashboard:view")}. Upcoming ones show in Coming up.</>,
    },
    {
      title: "What deactivating an employee does",
      body: (
        <>
          Their leave is hidden and cannot be filed or approved, and they are left out of payroll. Pay them what is still
          owed through {page("/offboarding", "Offboarding", "employees:view")}.
        </>
      ),
    },
    {
      title: "Downloading the employee list",
      body: <>Use the Export buttons on {page("/employees", "Employees", "employees:view")}.</>,
    },
    {
      title: "Making more room on screen",
      body: <>Use the button at the top left to shrink the sidebar to its icons, and again to bring it back.</>,
    },
  ];

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = topics.filter(({ title, body }) => {
    const text = `${title} ${textOf(body)}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / TOPICS_PER_PAGE));
  const current = Math.min(pageNumber, pageCount - 1);
  const start = current * TOPICS_PER_PAGE;
  const shown = matches.slice(start, start + TOPICS_PER_PAGE);

  return (
    <PageLayout title="Help & Support">
      <dl style={{ maxWidth: "40rem", margin: 0 }}>
        {shown.map(({ title, body }) => (
          <div key={title} className="mb-4">
            <dt className="font-semibold text-gray-900">{title}</dt>
            <dd className="text-sm text-gray-600" style={{ margin: 0 }}>{body}</dd>
          </div>
        ))}
      </dl>
      {matches.length === 0 && <p className="text-sm text-gray-500">No topics match your search.</p>}

      {pageCount > 1 && (
        <nav className="pager mt-4" aria-label="Help pages">
          <button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => setPageNumber(current - 1)}>
            <SidebarIcon name="chevronLeft" />
          </button>
          {Array.from({ length: pageCount }, (_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Page ${index + 1}`}
              aria-current={index === current ? "page" : undefined}
              onClick={() => setPageNumber(index)}
            >
              {index + 1}
            </button>
          ))}
          <button
            type="button"
            aria-label="Next page"
            disabled={current === pageCount - 1}
            onClick={() => setPageNumber(current + 1)}
          >
            <SidebarIcon name="chevronRight" />
          </button>
        </nav>
      )}

      <div className="help-search mt-6">
        <input
          type="search"
          aria-label="Search help"
          placeholder="Search help"
          className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-lg block w-full p-2.5"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPageNumber(0);
          }}
        />
      </div>
    </PageLayout>
  );
}

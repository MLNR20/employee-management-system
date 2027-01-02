import { Link } from "react-router-dom";
import PageLayout from "../../components/PageLayout";
import { useAccess } from "../../hooks/useEntities";

const linkClass = "font-semibold text-blue-700 hover:underline";

/** Answers to the usual questions, for every signed-in administrator. */
export default function Help() {
  const { can } = useAccess();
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
  ];

  return (
    <PageLayout title="Help & Support">
      <dl style={{ maxWidth: "40rem", margin: 0 }}>
        {topics.map(({ title, body }) => (
          <div key={title} className="mb-4">
            <dt className="font-semibold text-gray-900">{title}</dt>
            <dd className="text-sm text-gray-600" style={{ margin: 0 }}>{body}</dd>
          </div>
        ))}
      </dl>
    </PageLayout>
  );
}

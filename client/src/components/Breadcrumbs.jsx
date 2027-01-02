import { Link } from "react-router-dom";
import SidebarIcon from "./SidebarIcon";

/**
 * The trail to the current page.
 *
 *   <Breadcrumbs items={[{ label: "Home", to: "/employee" }, { label: "Leave" }]} />
 *
 * `items` runs from the top down. The last one is the current page, so it is never a link. Each of
 * the others is a link (`to`), a button (only `onClick`, e.g. to close a dialog) or plain text.
 */
export default function Breadcrumbs({ items }) {
  const crumb = ({ label, to, onClick }, current) => {
    if (current) return <span aria-current="page">{label}</span>;
    if (to) return <Link to={to}>{label}</Link>;
    if (onClick) {
      return (
        <button type="button" onClick={onClick}>
          {label}
        </button>
      );
    }
    return <span>{label}</span>;
  };

  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol>
        {items.map((item, index) => (
          <li key={item.label}>
            {index > 0 && <SidebarIcon name="chevronRight" />}
            {crumb(item, index === items.length - 1)}
          </li>
        ))}
      </ol>
    </nav>
  );
}

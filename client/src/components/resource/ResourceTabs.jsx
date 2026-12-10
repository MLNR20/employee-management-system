import { NavLink, useLocation } from "react-router-dom";
import { useAccess } from "../../hooks/useEntities";
import { resourceAccess } from "../../domain/role/access";

/**
 * Tabs across the list pages of resources that share one screen (resource.group). Each tab is a link
 * to that resource's own address, so a tab can be bookmarked and the add/edit pages return to it.
 * A page with unsaved work passes `canLeave`; returning false keeps the administrator on it.
 */
export default function ResourceTabs({ group, canLeave }) {
  const { can } = useAccess();
  const { pathname } = useLocation();

  return (
    <nav aria-label={group.title} className="mb-4 border-b border-gray-200">
      <ul className="flex flex-wrap -mb-px text-sm font-medium">
        {group.resources
          .filter((resource) => can(resourceAccess(resource).view))
          .map((resource) => (
            <li key={resource.key}>
              <NavLink
                to={resource.basePath}
                onClick={(event) => {
                  if (resource.basePath !== pathname && canLeave && !canLeave()) event.preventDefault();
                }}
                className={({ isActive }) =>
                  `inline-block px-4 py-3 border-b-2 rounded-t-lg ${
                    isActive
                      ? "text-blue-700 border-blue-700"
                      : "text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300"
                  }`
                }
              >
                {resource.title}
              </NavLink>
            </li>
          ))}
      </ul>
    </nav>
  );
}

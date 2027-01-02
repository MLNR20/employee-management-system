import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAccess } from "../hooks/useEntities";
import SidebarIcon from "./SidebarIcon";
import { helpSection, searchPages, sections } from "./sidebar";

/** The top bar's search for pages: matches drop down under the box, and Enter opens the first. */
export default function PageSearch() {
  const { can } = useAccess();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const open = focused && query.trim() !== "";
  const found = open ? searchPages([...sections, helpSection], query, can) : [];

  const openFirst = (event) => {
    event.preventDefault();
    if (!found.length) return;
    setQuery("");
    navigate(found[0].to);
  };

  return (
    <form
      role="search"
      className="topbar-search"
      onSubmit={openFirst}
      onFocus={() => setFocused(true)}
      // Tabbing on to a match keeps the list open; leaving the search closes it.
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setFocused(false)}
    >
      <input
        type="search"
        aria-label="Search pages"
        placeholder="Search pages"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && setQuery("")}
      />
      {open && (
        // Holding the focus in the box keeps the list there until the click lands.
        <div className="topbar-search-results" onMouseDown={(event) => event.preventDefault()}>
          {found.length ? (
            <ul>
              {found.map((page) => (
                <li key={page.to}>
                  <Link to={page.to} onClick={() => setQuery("")}>
                    <SidebarIcon name={page.icon} />
                    {page.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>No pages match.</p>
          )}
        </div>
      )}
    </form>
  );
}

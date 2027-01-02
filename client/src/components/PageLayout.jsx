import Card from "./Card";
import AdminBreadcrumbs from "./AdminBreadcrumbs";
import Navbar_DS from "./navbar_ds";
import SideBar from "./sidebar";

/**
 * The signed-in shell used by every dashboard page: sidebar, top bar and a content card. Over it,
 * `summary` sits bare (a row of stat cards), under `heading` if given, and `above` in a card of its own.
 * `bare` takes the border and padding off the content card, for pages that show a data table.
 * The breadcrumbs name the page by its `title`; `crumbs` replaces what follows the Dashboard in them.
 */
export default function PageLayout({ title, actions, heading, summary, above, crumbs, bare, children }) {
  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <AdminBreadcrumbs items={crumbs ?? [{ label: title }]} />
        {heading && (
          <header className="dash-header page-header">
            <h1 className="dash-heading">{heading}</h1>
          </header>
        )}
        {summary && <div>{summary}</div>}
        {above && <Card className={summary ? "mt-6" : ""}>{above}</Card>}
        <Card title={title} actions={actions} stackActions bare={bare} className={summary || above ? "mt-6" : ""}>
          {children}
        </Card>
      </div>
    </div>
  );
}

import Card from "./Card";
import PageHeader from "./PageHeader";
import AdminBreadcrumbs from "./AdminBreadcrumbs";
import Navbar_DS from "./navbar_ds";
import SideBar from "./sidebar";

/**
 * The signed-in shell used by every dashboard page: sidebar, top bar, a header with the page's `title`
 * and `actions`, and a content card. Between them, `summary` sits bare (a row of stat cards) and `above`
 * in a card of its own. `heading` words the header differently from the breadcrumbs.
 * `bare` takes the border and padding off the content card, for pages that show a data table.
 * The breadcrumbs name the page by its `title`; `crumbs` replaces what follows the Dashboard in them.
 */
export default function PageLayout({ title, actions, heading = title, summary, above, crumbs, bare, children }) {
  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <AdminBreadcrumbs items={crumbs ?? [{ label: title }]} />
        <PageHeader title={heading} actions={actions} />
        {summary && <div>{summary}</div>}
        {above && <Card className={summary ? "mt-6" : ""}>{above}</Card>}
        <Card bare={bare} padding="page-card" className={summary || above ? "mt-6" : ""}>
          {children}
        </Card>
      </div>
    </div>
  );
}

import Card from "./Card";
import Navbar_DS from "./navbar_ds";
import SideBar from "./sidebar";

/**
 * The signed-in shell used by every dashboard page: sidebar, top bar and a content card. Over it,
 * `summary` sits bare (a row of stat cards), under `heading` if given, and `above` in a card of its own.
 */
export default function PageLayout({ title, actions, heading, summary, above, children }) {
  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        {heading && (
          <header className="dash-header page-header">
            <h1 className="dash-heading">{heading}</h1>
          </header>
        )}
        {summary && <div className={heading ? undefined : "mt-14"}>{summary}</div>}
        {above && <Card className={summary ? "mt-6" : "mt-14"}>{above}</Card>}
        <Card title={title} actions={actions} stackActions className={summary || above ? "mt-6" : "mt-14"}>
          {children}
        </Card>
      </div>
    </div>
  );
}

import Card from "./Card";
import Navbar_DS from "./navbar_ds";
import SideBar from "./sidebar";

/**
 * The signed-in shell used by every dashboard page: sidebar, top bar and a content card. Over it,
 * `summary` sits bare (a row of stat cards) and `above` in a card of its own.
 */
export default function PageLayout({ title, actions, summary, above, children }) {
  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        {summary && <div className="mt-14">{summary}</div>}
        {above && <Card className={summary ? "mt-6" : "mt-14"}>{above}</Card>}
        <Card title={title} actions={actions} stackActions className={summary || above ? "mt-6" : "mt-14"}>
          {children}
        </Card>
      </div>
    </div>
  );
}

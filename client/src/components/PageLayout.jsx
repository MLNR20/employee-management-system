import Card from "./Card";
import Navbar_DS from "./navbar_ds";
import SideBar from "./sidebar";

/** The signed-in shell used by every dashboard page: sidebar, top bar and a content card, with `above` in a card of its own over it. */
export default function PageLayout({ title, actions, above, children }) {
  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        {above && <Card className="mt-14">{above}</Card>}
        <Card title={title} actions={actions} stackActions className={above ? "mt-6" : "mt-14"}>
          {children}
        </Card>
      </div>
    </div>
  );
}

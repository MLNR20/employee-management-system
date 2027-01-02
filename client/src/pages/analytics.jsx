import Navbar_DS from "../components/navbar_ds";
import SideBar from "../components/sidebar";
import AdminBreadcrumbs from "../components/AdminBreadcrumbs";
import HeadcountCards from "../components/HeadcountCards";
import HeadcountCharts from "../components/HeadcountCharts";
import { useAccess } from "../hooks/useEntities";

/** The page label, the day's attendance, and the employees month by month and by department. */
export default function Analytics() {
  const { can } = useAccess();

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <AdminBreadcrumbs items={[{ label: "Analytics" }]} />
        <header className="dash-header page-header">
          <h1 className="dash-heading">Analytics</h1>
        </header>
        <HeadcountCards />
        {/* Built from the employee records, so only for those who may see them. */}
        {can("employees:view") && <HeadcountCharts className="mt-4" />}
      </div>
    </div>
  );
}

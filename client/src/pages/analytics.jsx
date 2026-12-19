import Navbar_DS from "../components/navbar_ds";
import SideBar from "../components/sidebar";
import HeadcountCards from "../components/HeadcountCards";
import HeadcountCharts from "../components/HeadcountCharts";
import { useAccess } from "../hooks/useEntities";

/** The page label with today's date, today's headcount, and the employees month by month and by department. */
export default function Analytics() {
  const { can } = useAccess();

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <div className="mt-14 mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="mt-1 text-gray-500">
            {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>
        <HeadcountCards />
        {/* Built from the employee records, so only for those who may see them. */}
        {can("employees:view") && <HeadcountCharts className="mt-6" />}
      </div>
    </div>
  );
}

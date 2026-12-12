import Navbar_DS from "../components/navbar_ds";
import SideBar from "../components/sidebar";
import Clock from "../components/Clock";
import HeadcountCards from "../components/HeadcountCards";
import HeadcountCharts from "../components/HeadcountCharts";
import { useAccess } from "../hooks/useEntities";

/** The time today, today's headcount, and the employees month by month and by department. */
export default function Analytics() {
  const { can } = useAccess();

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <Clock className="mt-14 mb-6" />
        <HeadcountCards />
        {/* Built from the employee records, so only for those who may see them. */}
        {can("employees:view") && <HeadcountCharts className="mt-6" />}
      </div>
    </div>
  );
}

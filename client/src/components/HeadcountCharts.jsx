import Card from "./Card";
import LineChart from "./LineChart";
import PieChart from "./PieChart";
import { ChartSkeleton } from "./Skeleton";
import { headcountByDepartment, monthlyHeadcount } from "../domain/employee/headcount";
import { useEmployees } from "../hooks/useEntities";

const series = [
  { key: "employees", label: "Employees", color: "#2a78d6" },
  { key: "hired", label: "Joined", color: "#1a9d6c" },
  { key: "left", label: "Left", color: "#eb6834" },
];
const colors = ["#2a78d6", "#eb6834", "#1a9d6c", "#8a5cc2", "#d99a00", "#d9467a", "#0f8b9d", "#6b7280"];

// "Jan '26": without the apostrophe, "Jan 26" reads as a day.
const monthLabel = (date) =>
  `${new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", timeZone: "UTC" })} '${date.slice(2, 4)}`;

/** Employees month by month over the last year, and how today's employees split across departments. */
export default function HeadcountCharts({ className = "" }) {
  const { data: employees = [], isLoading, error } = useEmployees();

  // Past the palette's size, the smallest departments share one slice.
  const departments = headcountByDepartment(employees);
  const shown = departments.length > colors.length ? departments.slice(0, colors.length - 1) : departments;
  const rest = departments.slice(shown.length).reduce((sum, row) => sum + row.count, 0);
  const slices = [...shown, ...(rest ? [{ department: "Others", count: rest }] : [])].map((row, index) => ({
    key: row.department,
    label: row.department,
    value: row.count,
    color: colors[index],
  }));

  const content = (chart) => {
    if (isLoading) return <ChartSkeleton label="Loading the chart" />;
    if (error) return <p className="text-sm text-red-600 p-4">Something went wrong loading the employees.</p>;
    return chart;
  };

  return (
    <div className={`grid grid-cols-1 gap-6 xl:grid-cols-5 ${className}`.trim()}>
      <Card title="Employees by month" padding="p-4" className="xl:col-span-3">
        <p className="mb-4 text-sm text-gray-500">The last 12 months: employees at each month's end, and who joined and left.</p>
        {content(
          <LineChart title="Employees by month" series={series} points={monthlyHeadcount(employees)} formatDate={monthLabel} dateHeading="Month" />
        )}
      </Card>
      <Card title="By department" padding="p-4" className="xl:col-span-2">
        <p className="mb-4 text-sm text-gray-500">Current employees in each department.</p>
        {content(<PieChart title="Employees by department" slices={slices} />)}
      </Card>
    </div>
  );
}

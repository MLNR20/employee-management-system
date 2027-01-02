import Navbar_DS from "../../components/navbar_ds";
import SideBar from "../../components/sidebar";
import AdminBreadcrumbs from "../../components/AdminBreadcrumbs";
import Card from "../../components/Card";
import StatCard from "../../components/StatCard";
import PlusIcon from "../../components/PlusIcon";
import ExportButtons from "../../components/ExportButtons";
import EmployeeTable from "../../components/EmployeeTable";
import { useAccess, useEmployeeSummary } from "../../hooks/useEntities";
import { employeeUseCases } from "../../container";
import { Link } from "react-router-dom";
import { rehireTagLabel } from "../../domain/employee/separation";

const exportTable = (employees) => ({
  filename: "employees",
  title: "Employees",
  headers: ["Employment Code", "Full Name", "Email", "Position", "Salary", "Department", "Status", "Rehire Tag", "Hire Date"],
  rows: employees.map((e) => [
    e.employmentCode,
    e.fullName,
    e.email,
    e.position,
    e.salary,
    e.department,
    e.isActive ? "Active" : "Inactive",
    rehireTagLabel(e),
    e.hireDate ? new Date(e.hireDate).toLocaleDateString() : "",
  ]),
});

export default function View_Employees() {
  const { data: summary, isLoading: loadingSummary } = useEmployeeSummary();
  const { can } = useAccess();

  // A dash, not a zero, when the counts could not be read.
  const counts = { total: summary?.total ?? "-", active: summary?.active ?? "-", inactive: summary?.inactive ?? "-" };

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <AdminBreadcrumbs items={[{ label: "Employees" }]} />
        <header className="dash-header page-header">
          <h1 className="dash-heading">Employees</h1>
        </header>
        <div className="stat-grid">
          <StatCard label="Total employees" value={counts.total} note="In total" loading={loadingSummary} icon="users" />
          <StatCard label="Active employees" value={counts.active} note="Currently active" loading={loadingSummary} icon="checkCircle" tone="green" />
          <StatCard label="Inactive employees" value={counts.inactive} note="Currently inactive" loading={loadingSummary} icon="xCircle" tone="red" />
        </div>
        <Card
          bare
          title="Employees Management"
          actions={
            <div className="flex flex-row flex-wrap gap-2">
              {can("employees:create") && (
                <Link
                  to="/employees/add"
                  className="inline-flex items-center gap-2 text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-4 py-2.5"
                >
                  <PlusIcon />
                  Create Employee
                </Link>
              )}
              <ExportButtons getTable={async () => exportTable(await employeeUseCases.list())} />
            </div>
          }
          stackActions
          className="mt-6"
        >
          <EmployeeTable />
        </Card>
      </div>
    </div>
  );
}

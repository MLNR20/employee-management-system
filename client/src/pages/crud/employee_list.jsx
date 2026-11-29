import PageLayout from "../../components/PageLayout";
import EmployeeTable from "../../components/EmployeeTable";
import { useAccess } from "../../hooks/useEntities";
import { Link, useLocation } from "react-router-dom";

export default function Employee_List() {
  const { can } = useAccess();
  // The add view returns to the page it was opened from.
  const { pathname } = useLocation();

  return (
    <PageLayout title="Employee List">
      {can("employees:create") && (
        <div className="mb-6">
          <Link
            to="/employees/add"
            state={{ from: pathname }}
            className="inline-block text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5"
          >
            Add Employee
          </Link>
        </div>
      )}
      <EmployeeTable />
    </PageLayout>
  );
}

import { Link, useParams } from "react-router-dom";
import Navbar_DS from "../../components/navbar_ds";
import SideBar from "../../components/sidebar";
import AdminBreadcrumbs from "../../components/AdminBreadcrumbs";
import ProfileCard from "../../components/ProfileCard";
import EmergencyContactsSection from "../../components/EmergencyContactsSection";
import RehireTag from "../../components/RehireTag";
import { ManagerName } from "../../components/ManagerSelect";
import { EmploymentTypeName } from "../../components/EmploymentTypeSelect";
import { useAccess, useEmployee } from "../../hooks/useEntities";
import { formatDay } from "../../domain/dashboard/overview";

const details = (employee) => [
  { label: "First name", value: employee.first_name },
  { label: "Last name", value: employee.last_name },
  { label: "Email", value: employee.email },
  { label: "Position", value: employee.position },
  { label: "Department", value: employee.department },
  { label: "Employment code", value: employee.employmentCode },
  { label: "Employment type", value: <EmploymentTypeName id={employee.employmentTypeId} /> },
  { label: "Manager", value: <ManagerName id={employee.managerId} /> },
  { label: "Hire date", value: employee.hireDate && new Date(employee.hireDate).toLocaleDateString() },
  { label: "Birth date", value: employee.birthDate && formatDay(employee.birthDate, { month: "long", day: "numeric", year: "numeric" }) },
  { label: "Salary", value: employee.salary },
  { label: "Rehire tag", value: <RehireTag employee={employee} /> },
];

/** One employee as an administrator sees them: the employee's own profile card, with the HR details too. */
export default function EmployeeDetails() {
  const { id } = useParams();
  const { data: employee, isLoading } = useEmployee(id);
  const { can } = useAccess();

  return (
    <div>
      <SideBar />
      <Navbar_DS />
      <div className="p-8 main-content">
        <AdminBreadcrumbs items={[{ label: "Employees", to: "/employees" }, { label: "Employee Details" }]} />
        <ProfileCard
          person={employee}
          isLoading={isLoading}
          title="Employee details"
          rows={employee ? details(employee) : []}
          errorMessage="This employee could not be loaded."
          footer={employee && <EmergencyContactsSection employeeId={employee.id} canEdit={can("employees:edit")} />}
          actions={
            <>
              {employee && (
                <span className="profile-badge" style={employee.isActive ? undefined : { background: "#b91c1c" }}>
                  {employee.isActive ? "Active" : "Inactive"}
                </span>
              )}
              <Link to="/employees" className="leave-cancel">
                Back
              </Link>
              {employee && can("employees:edit") && (
                <Link to={`/employees/edit/${employee.id}`} className="leave-cancel">
                  Edit
                </Link>
              )}
            </>
          }
        />
      </div>
    </div>
  );
}

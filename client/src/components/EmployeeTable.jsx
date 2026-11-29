import DataTable from "./datatable/DataTable";
import { useAccess, useEmployeesPage, useRemoveEmployee } from "../hooks/useEntities";
import { useServerTable } from "../hooks/useServerTable";
import Swal from "sweetalert2";
import { Link, useLocation } from "react-router-dom";
import { ManagerName } from "./ManagerSelect";
import { EmploymentTypeName } from "./EmploymentTypeSelect";
import RehireTag from "./RehireTag";
import { rehireTagLabel } from "../domain/employee/separation";

const columns = [
  { key: "index", header: "#", sortable: false, searchable: false, render: (_, index) => index + 1 },
  { key: "employmentCode", header: "Employment Code", sortKey: "employmentCode", render: (e) => e.employmentCode || "—" },
  { key: "fullName", header: "Full Name", sortKey: "first_name", accessor: (e) => e.fullName },
  { key: "email", header: "Email", sortKey: "email" },
  { key: "position", header: "Position", sortKey: "position" },
  { key: "manager", header: "Manager", sortable: false, searchable: false, render: (e) => <ManagerName id={e.managerId} /> },
  {
    key: "employmentType",
    header: "Employment Type",
    sortable: false,
    searchable: false,
    render: (e) => <EmploymentTypeName id={e.employmentTypeId} />,
  },
  { key: "salary", header: "Salary", sortKey: "salary" },
  { key: "department", header: "Department", sortKey: "department" },
  {
    key: "isActive",
    header: "Status",
    sortKey: "isActive",
    accessor: (e) => (e.isActive ? "Active" : "Inactive"),
    render: (e) => (
      <span
        className={`px-2 py-1 rounded-full text-xs font-medium ${
          e.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
        }`}
      >
        {e.isActive ? "Active" : "Inactive"}
      </span>
    ),
  },
  {
    key: "rehireStatus",
    header: "Rehire Tag",
    sortKey: "rehireStatus",
    accessor: (e) => rehireTagLabel(e),
    render: (e) => <RehireTag employee={e} />,
  },
  {
    key: "hireDate",
    header: "Hire Date",
    sortKey: "hireDate",
    accessor: (e) => (e.hireDate ? new Date(e.hireDate) : undefined),
    render: (e) => (e.hireDate ? new Date(e.hireDate).toLocaleDateString() : ""),
  },
];

/** The server-paginated employees datatable, with Delete, Edit and Offboarding on each row. */
export default function EmployeeTable() {
  const table = useServerTable();
  const { data: page, isLoading, isFetching, isPlaceholderData, error } = useEmployeesPage(table.params);
  const removeEmployee = useRemoveEmployee();
  const { can } = useAccess();
  // The edit view returns to the page it was opened from.
  const { pathname } = useLocation();

  const confirmDelete = (id) => {
    Swal.fire({
      title: "Are you sure?",
      text: "They disappear from the system, with their documents, files, shift schedule, job applications and contacts. The database keeps the records, but there is no restore button.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Delete",
    }).then((result) => {
      if (!result.isConfirmed) return;

      removeEmployee.mutate(id, {
        onSuccess: () =>
          Swal.fire("Employee Deleted!", "The employee has been removed.", "success"),
        // Deleting is refused for anyone with history, e.g. an offboarding: say why.
        onError: (err) =>
          Swal.fire("Could not delete", err.response?.data?.message ?? "Something went wrong.", "error"),
      });
    });
  };

  const tableColumns = [
    ...columns,
    {
      key: "operations",
      header: "Operations",
      render: (e) => (
        <div className="flex flex-row gap-2">
          {can("employees:delete") && (
            <button
              className="focus:outline-none text-white bg-red-700 hover:bg-red-800 focus:ring-4 focus:ring-red-300 font-medium rounded-lg text-sm px-5 py-2.5"
              onClick={() => confirmDelete(e.id)}
            >
              Delete
            </button>
          )}
          {can("employees:edit") && (
            <Link
              to={`/employees/edit/${e.id}`}
              state={{ from: pathname }}
              className="focus:outline-none text-white bg-purple-700 hover:bg-purple-800 focus:ring-4 focus:ring-purple-300 font-medium rounded-lg text-sm px-5 py-2.5"
            >
              Edit
            </Link>
          )}
          <Link
            to={`/offboarding?employee=${e.id}`}
            className="focus:outline-none text-gray-900 bg-white border border-gray-300 hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 font-medium rounded-lg text-sm px-5 py-2.5"
          >
            Offboarding
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={tableColumns}
      data={page?.items ?? []}
      total={page?.total ?? 0}
      server={table}
      isLoading={isLoading}
      isFetching={isFetching}
      isRendering={isPlaceholderData}
      error={error}
      emptyMessage="No records found."
    />
  );
}

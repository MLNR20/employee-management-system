import { useState } from "react";
import DataTable from "./datatable/DataTable";
import EmployeeFilter from "./EmployeeFilter";
import EmployeeTableFilters from "./EmployeeTableFilters";
import { useAccess, useEmployeesPage, useRemoveEmployee } from "../hooks/useEntities";
import { useServerTable } from "../hooks/useServerTable";
import Swal from "sweetalert2";
import { Link } from "react-router-dom";
import { ManagerName } from "./ManagerSelect";
import { EmploymentTypeName } from "./EmploymentTypeSelect";
import RehireTag from "./RehireTag";
import Avatar from "./Avatar";
import { rehireTagLabel } from "../domain/employee/separation";

const columns = [
  { key: "index", header: "#", sortable: false, searchable: false, render: (_, index) => index + 1 },
  {
    key: "profile",
    header: "Profile",
    sortable: false,
    searchable: false,
    render: (e) => <Avatar firstName={e.first_name} seed={e.id} />,
  },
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

const statusFilters = [
  { label: "All", active: undefined },
  { label: "Active", active: true },
  { label: "Inactive", active: false },
];

/**
 * The server-paginated employees datatable, with Details, Delete, Edit and Offboarding on each row, and tabs
 * above it to show everyone, only active or only inactive employees, and a filter by department and position.
 */
export default function EmployeeTable() {
  const table = useServerTable();
  const [active, setActive] = useState(undefined);
  const [filters, setFilters] = useState({ department: "", position: "", employmentTypeId: "" });
  const { data: page, isLoading, isFetching, isPlaceholderData, error } = useEmployeesPage({
    ...table.params,
    ...filters,
    active,
  });
  const removeEmployee = useRemoveEmployee();
  const { can } = useAccess();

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
          <Link
            to={`/employees/${e.id}`}
            className="focus:outline-none text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5"
          >
            Details
          </Link>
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

  const show = (next) => {
    setActive(next);
    table.setPage(1);
  };
  // The Filter popover and the dropdowns beside the search box share one state; each sends only what it changed.
  const narrow = (changes) => {
    setFilters((was) => ({ ...was, ...changes }));
    table.setPage(1);
  };

  return (
    <>
      <div role="group" aria-label="Filter by status" className="flex flex-wrap mb-4 border-b border-gray-200 text-sm font-medium">
        {statusFilters.map((filter) => (
          <button
            key={filter.label}
            type="button"
            aria-pressed={active === filter.active}
            onClick={() => show(filter.active)}
            className={`px-4 py-3 -mb-px border-b-2 rounded-t-lg ${
              active === filter.active
                ? "text-blue-700 border-blue-700"
                : "text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300"
            }`}
          >
            {filter.label}
          </button>
        ))}
        <div className="ml-auto mb-2">
          <EmployeeFilter department={filters.department} position={filters.position} onChange={narrow} />
        </div>
      </div>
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
        toolbar={<EmployeeTableFilters filters={filters} onChange={narrow} />}
      />
    </>
  );
}

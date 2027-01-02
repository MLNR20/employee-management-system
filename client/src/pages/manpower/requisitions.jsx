import { useCallback, useState } from "react";
import PageLayout from "../../components/PageLayout";
import DataTable from "../../components/datatable/DataTable";
import DetailDrawer from "../../components/employee/DetailDrawer";
import { requisitionColumns, requisitionDetails } from "../../components/manpower/manpowerView";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { requisitionsPage } from "../../infrastructure/repositories/tablePages";

/**
 * Every manpower requisition, for administrators. Read only: managers send them and HR and upper
 * management decide them in the employee portal.
 */
export default function ManpowerRequisitions() {
  const { table, tableProps, rows } = useTablePage(["manpower-requisitions"], requisitionsPage);
  const [detailId, setDetailId] = useState(null);
  const close = useCallback(() => setDetailId(null), []);
  const shown = rows.find((r) => r._id === detailId);

  const columns = [
    { key: "requestedByName", header: "Requested by" },
    { key: "departmentName", header: "Department" },
    ...requisitionColumns,
    {
      key: "operations",
      header: "Operations",
      sortable: false,
      searchable: false,
      render: (r) => (
        <button
          type="button"
          className="focus:outline-none text-white bg-blue-700 hover:bg-blue-800 font-medium rounded-lg text-sm px-5 py-2.5"
          aria-label={`View ${r.jobTitle}`}
          onClick={() => setDetailId(r._id)}
        >
          View
        </button>
      ),
    },
  ];

  return (
    <PageLayout
      bare title="Manpower Requisitions">
      <DataTable
        columns={serverColumns(columns)}
        {...tableProps}
        getRowId={(r) => r._id}
        emptyMessage={table.search ? "No requisitions match your search." : "No requisitions have been submitted."}
      />
      {shown && (
        <DetailDrawer
          title="Requisition details"
          heading={shown.jobTitle}
          status={shown.status}
          rows={requisitionDetails(shown)}
          history={shown.history}
          onClose={close}
        />
      )}
    </PageLayout>
  );
}

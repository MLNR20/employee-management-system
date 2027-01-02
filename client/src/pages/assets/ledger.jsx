import PageLayout from "../../components/PageLayout";
import DataTable from "../../components/datatable/DataTable";
import { serverColumns, useTablePage } from "../../hooks/useTablePage";
import { ledgerPage } from "../../infrastructure/repositories/tablePages";
import { Badge } from "../../resources/shared";

const tones = { Returned: "bg-green-100 text-green-700", "Still out": "bg-yellow-100 text-yellow-700" };
const when = (value) => (value ? new Date(value).toLocaleString() : "—");

/** The inventory ledger: every time an item was borrowed, by whom, and when it came back. */
export default function InventoryLedger() {
  // Under the "inventory" key, so changing an item refreshes it.
  const { table, tableProps } = useTablePage(["inventory", "borrowings"], ledgerPage);

  const columns = [
    { key: "item", header: "Item" },
    { key: "serialNumber", header: "Serial number" },
    { key: "employee", header: "Borrowed by" },
    { key: "borrowedAt", header: "Borrowed", accessor: (r) => new Date(r.borrowedAt), render: (r) => when(r.borrowedAt) },
    {
      key: "returnedAt",
      header: "Returned",
      accessor: (r) => (r.returnedAt ? new Date(r.returnedAt) : undefined),
      render: (r) => when(r.returnedAt),
    },
    { key: "status", header: "Status", render: (r) => <Badge value={r.status} tones={tones} /> },
  ];

  return (
    <PageLayout
      bare title="Inventory Ledger">
      <DataTable
        columns={serverColumns(columns)}
        {...tableProps}
        emptyMessage={table.search ? "No borrowings match your search." : "Nothing has been borrowed yet."}
      />
    </PageLayout>
  );
}

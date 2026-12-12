import PageLayout from "../../components/PageLayout";
import DataTable from "../../components/datatable/DataTable";
import { useBorrowingLedger, useEmployees, useInventory } from "../../hooks/useEntities";
import { Badge, nameOf } from "../../resources/shared";

const tones = { Returned: "bg-green-100 text-green-700", "Still out": "bg-yellow-100 text-yellow-700" };
const when = (value) => (value ? new Date(value).toLocaleString() : "—");

/** The inventory ledger: every time an item was borrowed, by whom, and when it came back. */
export default function InventoryLedger() {
  const { data: borrowings = [], isLoading, error } = useBorrowingLedger();
  const { data: items = [], isLoading: loadingItems } = useInventory();
  const { data: employees = [], isLoading: loadingEmployees } = useEmployees();

  const rows = borrowings.map((borrowing) => ({
    ...borrowing,
    item: nameOf(items, borrowing.itemId, (item) => item.name),
    serialNumber: nameOf(items, borrowing.itemId, (item) => item.serialNumber),
    employee: nameOf(employees, borrowing.employeeId, (employee) => employee.fullName),
    status: borrowing.returnedAt ? "Returned" : "Still out",
  }));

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
    <PageLayout title="Inventory Ledger">
      <DataTable
        columns={columns}
        data={rows}
        isLoading={isLoading || loadingItems || loadingEmployees}
        error={error}
        emptyMessage="Nothing has been borrowed yet."
      />
    </PageLayout>
  );
}

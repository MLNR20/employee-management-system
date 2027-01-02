// The paged lists behind the tables that are not plain CRUD resources (those use hooks.usePage).
import { AdministratorAccount } from "../../domain/auth/AdministratorAccount";
import { Borrowing } from "../../domain/inventory/Borrowing";
import { Ticket } from "../../domain/ticket/Ticket";
import { apiClient } from "../http/apiClient";
import { getTablePage } from "../http/getTablePage";

const adminPage = (path, options) => (params) => getTablePage(apiClient, path, params, options);

// The server adds the names the ledger shows to each borrowing.
const ledgerRow = (raw) => {
  const { item, serialNumber, employee, status } = raw;
  return Object.assign(Borrowing.fromApi(raw), { item, serialNumber, employee, status });
};

export const administratorsPage = adminPage("/administrators/", { fromApi: AdministratorAccount.fromApi });
export const ticketsPage = adminPage("/tickets/", { fromApi: Ticket.fromApi });
export const requisitionsPage = adminPage("/manpower-requisitions/");
export const ledgerPage = adminPage("/inventory/borrowings", { fromApi: ledgerRow });
export const plannerPage = adminPage("/shift-assignments/planner", {
  fromApi: ({ _id, first_name, fullName }) => ({ id: _id, first_name, fullName }),
});
export const payrollPage = adminPage("/payroll");

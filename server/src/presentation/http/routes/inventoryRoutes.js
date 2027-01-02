import express from "express";
import { createCrudRouter, toDto } from "./crudRouter.js";
import { pageable } from "../listPage.js";
import { ledgerColumns } from "../listColumns.js";

export const createInventoryRouter = ({
  inventoryUseCases,
  borrowingUseCases, // optional: without it /inventory/borrowings is not served
  requireAuth,
  employeeUseCases, // names for a page of the ledger
  canViewEmployees = async () => true,
}) => {
  const router = express.Router();
  router.use(requireAuth);

  // Before the CRUD routes, so "borrowings" is not read as an item id.
  if (borrowingUseCases) {
    // A page of the ledger is searched and sorted by names, so the server puts them in.
    const named = async (req, borrowings) => {
      const [items, employees] = await Promise.all([
        inventoryUseCases.listItems(),
        (await canViewEmployees(req)) ? employeeUseCases.listEmployees() : [],
      ]);
      const byId = (list) => new Map(list.map((entry) => [String(entry.id), entry]));
      const itemById = byId(items);
      const employeeById = byId(employees);
      return borrowings.map((borrowing) => {
        const item = itemById.get(String(borrowing.itemId));
        const employee = employeeById.get(String(borrowing.employeeId));
        return {
          ...borrowing,
          item: item?.name ?? "(removed)",
          serialNumber: item ? item.serialNumber : "(removed)",
          employee: employee ? `${employee.first_name} ${employee.last_name}` : "(removed)",
          status: borrowing.returnedAt ? "Returned" : "Still out",
        };
      });
    };

    router.get("/borrowings", pageable(ledgerColumns), async (req, res) => {
      let borrowings = (await borrowingUseCases.listLedger()).map(toDto);
      if (req.query.page !== undefined) borrowings = await named(req, borrowings);
      res.status(200).json({ count: borrowings.length, data: borrowings });
    });
  }

  return createCrudRouter({
    router,
    entityName: "Inventory item",
    useCases: {
      list: inventoryUseCases.listItems,
      listPage: inventoryUseCases.listItemsPage,
      get: inventoryUseCases.getItem,
      add: inventoryUseCases.addItem,
      update: inventoryUseCases.updateItem,
      remove: inventoryUseCases.deleteItem,
    },
  });
};

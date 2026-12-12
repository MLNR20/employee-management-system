import express from "express";
import { createCrudRouter, toDto } from "./crudRouter.js";

export const createInventoryRouter = ({
  inventoryUseCases,
  borrowingUseCases, // optional: without it /inventory/borrowings is not served
  requireAuth,
}) => {
  const router = express.Router();
  router.use(requireAuth);

  // Before the CRUD routes, so "borrowings" is not read as an item id.
  if (borrowingUseCases) {
    router.get("/borrowings", async (req, res) => {
      const borrowings = await borrowingUseCases.listLedger();
      res.status(200).json({ count: borrowings.length, data: borrowings.map(toDto) });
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

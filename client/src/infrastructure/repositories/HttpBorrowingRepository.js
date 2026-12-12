import { apiClient } from "../http/apiClient";
import { Borrowing } from "../../domain/inventory/Borrowing";

/** Read-only: borrowing and returning are done by employees in their portal. */
export class HttpBorrowingRepository {
  constructor(client = apiClient) {
    this.client = client;
  }

  /** Every borrowing by anyone, newest first. */
  async getLedger() {
    const { data } = await this.client.get("/inventory/borrowings");
    return data.data.map(Borrowing.fromApi);
  }
}

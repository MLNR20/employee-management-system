import { HttpRepository } from "../http/HttpRepository";
import { Ticket } from "../../domain/ticket/Ticket";

/** Employees send tickets through the portal, so HR only reads them and moves their status. */
export class HttpTicketRepository extends HttpRepository {
  constructor() {
    super({ resource: "tickets", fromApi: Ticket.fromApi });
  }

  async updateStatus(id, status) {
    const { data } = await this.client.put(`/${this.resource}/${id}/status`, { status });
    return this.fromApi(data);
  }
}

import mongoose from "mongoose";
import { MongoRepository } from "./MongoRepository.js";
import { Ticket } from "../../../domain/ticket/Ticket.js";
import { TicketModel } from "./models/ticketModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toTicket = (doc) =>
  new Ticket({
    ...toBaseProps(doc),
    employeeId: String(doc.employeeId),
    description: doc.description,
    status: doc.status,
  });

export class MongoTicketRepository extends MongoRepository {
  constructor() {
    super({ model: TicketModel, toEntity: toTicket });
  }

  async findAll() {
    const docs = await TicketModel.find().sort({ createdAt: -1 }).lean();
    return docs.map(toTicket);
  }

  async findByEmployeeId(employeeId) {
    if (!mongoose.isValidObjectId(employeeId)) return [];
    const docs = await TicketModel.find({ employeeId }).sort({ createdAt: -1 }).lean();
    return docs.map(toTicket);
  }

  async removeForEmployee(employeeId) {
    if (!mongoose.isValidObjectId(employeeId)) return;
    await TicketModel.softDelete({ employeeId });
  }
}

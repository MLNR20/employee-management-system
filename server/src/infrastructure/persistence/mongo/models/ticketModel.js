import mongoose from "mongoose";
import { createEntitySchema } from "./baseSchema.js";
import { softDeletePlugin } from "./softDelete.js";
import { TicketStatus } from "../../../../domain/ticket/Ticket.js";

const ticketsSchema = createEntitySchema({
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "employees", required: true },
  description: { type: String, required: true, trim: true },
  status: { type: String, enum: Object.values(TicketStatus), default: TicketStatus.OPEN },
});

ticketsSchema.plugin(softDeletePlugin);
ticketsSchema.index({ employeeId: 1 });

export const TicketModel = mongoose.model("tickets", ticketsSchema);

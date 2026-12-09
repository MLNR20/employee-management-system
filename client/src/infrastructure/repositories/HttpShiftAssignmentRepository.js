import { HttpRepository } from "../http/HttpRepository";
import { ShiftAssignment } from "../../domain/shift/WorkShift";

export class HttpShiftAssignmentRepository extends HttpRepository {
  constructor() {
    super({ resource: "shift-assignments", fromApi: ShiftAssignment.fromApi });
  }

  /** The assignment with its hours worked, overtime and holiday work. */
  async getHours(id) {
    const { data } = await this.client.get(`/${this.resource}/${id}/hours`);
    return this.fromApi(data);
  }
}

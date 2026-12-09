import { Repository } from "../Repository.js";

/** @extends {Repository<import("./Holiday").Holiday>} */
export class HolidayRepository extends Repository {
  /** @returns {Promise<import("./Holiday").Holiday[]>} holidays from `from` to `to` ("YYYY-MM-DD", both included) */
  async findBetween(from, to) {
    throw new Error("HolidayRepository.findBetween not implemented");
  }
}

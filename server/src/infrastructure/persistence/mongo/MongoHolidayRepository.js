import { MongoRepository } from "./MongoRepository.js";
import { Holiday } from "../../../domain/holiday/Holiday.js";
import { InvalidStateError } from "../../../domain/errors.js";
import { HolidayModel } from "./models/holidayModel.js";
import { toBaseProps } from "./models/baseSchema.js";

const toHoliday = (doc) => new Holiday({ ...toBaseProps(doc), date: doc.date, name: doc.name, type: doc.type ?? "regular" });

export class MongoHolidayRepository extends MongoRepository {
  constructor() {
    super({
      model: HolidayModel,
      toEntity: toHoliday,
      searchFields: ["date", "name"],
      duplicateError: () => new InvalidStateError("A holiday is already set for that date"),
    });
  }

  async findBetween(from, to) {
    const docs = await HolidayModel.find({ date: { $gte: from, $lte: to } }).sort({ date: 1 }).lean();
    return docs.map(toHoliday);
  }
}

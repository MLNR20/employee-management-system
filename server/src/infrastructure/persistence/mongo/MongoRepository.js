import mongoose from "mongoose";
import { Repository } from "../../../domain/interfaces/Repository.js";

const DUPLICATE_KEY = 11000;

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A search term as a case-insensitive "contains" match. */
export const searchPattern = (search) => new RegExp(escapeRegExp(search), "i");

/**
 * Generic MongoDB implementation of the Repository contract. A concrete
 * repository only says which model it uses, how a stored document becomes a
 * domain entity, and which domain error a duplicate key should raise.
 *
 * @template {import("../../../domain/Entity").Entity} T
 */
export class MongoRepository extends Repository {
  /**
   * @param {Object} options
   * @param {import("mongoose").Model} options.model
   * @param {(doc: object) => T} options.toEntity maps a lean document to an entity
   * @param {() => Error} [options.duplicateError] error raised on a unique-index violation
   * @param {string[]} [options.searchFields] text fields a page search looks in (none: search is ignored)
   * @param {object} [options.baseFilter] a condition every read and write is limited to, e.g. { deletedAt: null }
   *   so that soft-deleted documents are invisible
   * @param {string[]} [options.filterFields] fields a page request may narrow by exact value
   */
  constructor({ model, toEntity, duplicateError, searchFields = [], baseFilter = {}, filterFields = [] }) {
    super();
    this.model = model;
    this.toEntity = toEntity;
    this.duplicateError = duplicateError;
    this.searchFields = searchFields;
    this.baseFilter = baseFilter;
    this.filterFields = filterFields;
  }

  async findAll() {
    const docs = await this.model.find(this.baseFilter).lean();
    return docs.map(this.toEntity);
  }

  /** The condition a page request selects by. */
  async pageFilter({ search, active, ...exact }, scope = {}) {
    // Documents saved before the flag existed count as active, as in summary().
    const status = active === undefined ? {} : { isActive: active ? { $ne: false } : false };
    const chosen = Object.fromEntries(this.filterFields.filter((field) => exact[field]).map((field) => [field, exact[field]]));
    return { ...this.baseFilter, ...scope, ...status, ...chosen, ...(await this.searchFilter(search)) };
  }

  /** `scope` is a further condition set by a subclass, never by the request. */
  async findPage(request, scope = {}) {
    const { page, pageSize, sortBy, sortDir = 1 } = request;
    const filter = await this.pageFilter(request, scope);
    // Only real fields of the model can be sorted on; anything else falls back to newest first.
    const sort = sortBy && this.model.schema.path(sortBy) ? { [sortBy]: sortDir } : { createdAt: -1 };

    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ ...sort, _id: 1 }) // _id keeps the order stable between pages when values tie
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return { items: docs.map(this.toEntity), total };
  }

  async summary() {
    const [total, inactive] = await Promise.all([
      this.model.countDocuments(this.baseFilter),
      this.model.countDocuments({ ...this.baseFilter, isActive: false }), // documents saved before the flag existed count as active
    ]);
    return { total, active: total - inactive, inactive };
  }

  async findById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await this.model.findOne({ _id: id, ...this.baseFilter }).lean();
    return doc ? this.toEntity(doc) : null;
  }

  async create(data) {
    try {
      const doc = await this.model.create(data);
      return this.toEntity(doc.toObject());
    } catch (error) {
      this.#rethrow(error);
    }
  }

  async update(id, data) {
    if (!mongoose.isValidObjectId(id)) return null;
    try {
      const doc = await this.model
        .findOneAndUpdate({ _id: id, ...this.baseFilter }, data, { returnDocument: "after", runValidators: true })
        .lean();
      return doc ? this.toEntity(doc) : null;
    } catch (error) {
      this.#rethrow(error);
    }
  }

  /** Deletes for good, unless the model soft deletes (see models/softDelete.js). */
  async remove(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    const filter = { _id: id, ...this.baseFilter };
    if (this.model.softDelete) return (await this.model.softDelete(filter)).modifiedCount > 0;
    return Boolean(await this.model.findOneAndDelete(filter));
  }

  /** A subclass may widen the search, e.g. to names held in another collection. */
  async searchFilter(search) {
    if (!search || this.searchFields.length === 0) return {};
    const pattern = searchPattern(search);
    return { $or: this.searchFields.map((field) => ({ [field]: pattern })) };
  }

  #rethrow(error) {
    if (error.code === DUPLICATE_KEY && this.duplicateError) throw this.duplicateError();
    throw error;
  }
}

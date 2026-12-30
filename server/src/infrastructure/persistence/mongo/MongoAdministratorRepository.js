import mongoose from "mongoose";
import { AdministratorRepository } from "../../../domain/interfaces/AdministratorRepository.js";
import { Administrator } from "../../../domain/administrator/Administrator.js";
import { DuplicateAdministratorError } from "../../../domain/errors.js";
import { AdministratorModel } from "./models/administratorModel.js";
import { toBaseProps } from "./models/baseSchema.js";
import { MongoRefreshSessions } from "./refreshSessions.js";

const DUPLICATE_KEY = 11000;

const toAdministrator = (doc) =>
  doc &&
  new Administrator({
    ...toBaseProps(doc),
    username: doc.username,
    first_name: doc.first_name,
    last_name: doc.last_name,
    email: doc.email,
    passwordHash: doc.password,
  });

export class MongoAdministratorRepository extends AdministratorRepository {
  #sessions = new MongoRefreshSessions(AdministratorModel);

  async findById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return toAdministrator(await AdministratorModel.findById(id).lean());
  }

  async findByUsername(username) {
    return toAdministrator(await AdministratorModel.findOne({ username }).lean());
  }

  async findAll() {
    const docs = await AdministratorModel.find({}).lean();
    return docs.map(toAdministrator);
  }

  count() {
    return AdministratorModel.countDocuments();
  }

  async create({ username, first_name, last_name, email, passwordHash }) {
    try {
      const doc = await AdministratorModel.create({
        username,
        first_name,
        last_name,
        email,
        password: passwordHash,
      });
      return toAdministrator(doc.toObject());
    } catch (error) {
      if (error.code === DUPLICATE_KEY) throw new DuplicateAdministratorError();
      throw error;
    }
  }

  async setPasswordHash(id, passwordHash) {
    if (!mongoose.isValidObjectId(id)) return;
    await AdministratorModel.updateOne({ _id: id }, { password: passwordHash, refreshSessions: [] });
  }

  async addRefreshSession(id, session, limit) {
    await this.#sessions.add(id, session, limit);
  }

  async rotateRefreshSession(id, sessionId, expectedHash, next) {
    return this.#sessions.rotate(id, sessionId, expectedHash, next);
  }

  async rotateFromPreviousRefreshSession(id, sessionId, previousHash, next, since) {
    return this.#sessions.rotateFromPrevious(id, sessionId, previousHash, next, since);
  }

  async removeRefreshSession(id, sessionId) {
    await this.#sessions.remove(id, sessionId);
  }
}

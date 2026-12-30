// The refresh sessions kept on an account document, one for each signed-in device.
import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    sessionId: String,
    hash: String, // fingerprint of the current refresh token
    previousHash: String, // the one it replaced, and when: see the reuse window
    rotatedAt: Date,
    expiresAt: Date,
  },
  { _id: false }
);

export const refreshSessionsField = { type: [sessionSchema], select: false };

export class MongoRefreshSessions {
  constructor(model) {
    this.model = model;
  }

  async add(id, session, limit) {
    if (!mongoose.isValidObjectId(id)) return;
    await this.model.updateOne({ _id: id }, { $pull: { refreshSessions: { expiresAt: { $lt: new Date() } } } });
    await this.model.updateOne(
      { _id: id },
      {
        $push: {
          refreshSessions: {
            $each: [{ ...session, previousHash: null, rotatedAt: new Date() }],
            $sort: { rotatedAt: 1 },
            $slice: -limit,
          },
        },
      }
    );
  }

  // Matching on the current hash makes the swap atomic: only one caller can win.
  async rotate(id, sessionId, expectedHash, { hash, expiresAt }) {
    return this.#update(id, { sessionId, hash: expectedHash }, {
      hash,
      expiresAt,
      previousHash: expectedHash,
      rotatedAt: new Date(),
    });
  }

  // rotatedAt is left alone, so repeating this does not extend the window.
  async rotateFromPrevious(id, sessionId, previousHash, { hash, expiresAt }, since) {
    return this.#update(id, { sessionId, previousHash, rotatedAt: { $gte: since } }, { hash, expiresAt });
  }

  async remove(id, sessionId) {
    if (!mongoose.isValidObjectId(id)) return;
    await this.model.updateOne({ _id: id }, { $pull: { refreshSessions: { sessionId } } });
  }

  async #update(id, match, changes) {
    if (!mongoose.isValidObjectId(id)) return false;
    const set = Object.fromEntries(Object.entries(changes).map(([key, value]) => [`refreshSessions.$.${key}`, value]));
    const result = await this.model.updateOne({ _id: id, refreshSessions: { $elemMatch: match } }, { $set: set });
    return result.modifiedCount === 1;
  }
}

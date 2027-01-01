import crypto from "crypto";
import jwt from "jsonwebtoken";
import { TokenService } from "../../application/ports/TokenService.js";
import { InvalidTokenError, TokenExpiredError } from "../../domain/errors.js";

export class JwtTokenService extends TokenService {
  constructor({ accessSecret, refreshSecret, accessTtl, refreshTtl }) {
    super();
    this.accessSecret = accessSecret;
    this.refreshSecret = refreshSecret;
    this.accessTtl = accessTtl;
    this.refreshTtl = refreshTtl;
  }

  /**
   * `access` carries what the administrator may do, resolved when the token is issued:
   * the names of their active roles and the union of those roles' permissions ("<module>:<action>").
   * Changes to roles reach a signed-in administrator when the token is next renewed.
   */
  signAccessToken(admin, access = {}) {
    return jwt.sign(
      {
        id: admin.id,
        username: admin.username,
        first_name: admin.first_name,
        last_name: admin.last_name,
        roles: access.roles ?? [],
        permissions: access.permissions ?? [],
      },
      this.accessSecret,
      { expiresIn: this.accessTtl }
    );
  }

  signRefreshToken(account, sessionId) {
    // jti makes every refresh token unique, even two signed in the same second;
    // without it, rotation could hand back the very token it is replacing.
    // sid names the signed-in device, and stays the same as its token is rotated.
    return jwt.sign({ id: account.id, sid: sessionId, jti: crypto.randomUUID() }, this.refreshSecret, {
      expiresIn: this.refreshTtl,
    });
  }

  // Signed with its own key, so a ticket is never taken for an access token or the other way round.
  signSocketTicket({ iat, exp, ...claims }) {
    return jwt.sign(claims, this.#socketSecret(), { expiresIn: "60s" });
  }

  verifySocketTicket(ticket) {
    return this.#verify(ticket, this.#socketSecret());
  }

  /** When a token this service signed runs out. */
  expiryOf(token) {
    return new Date(jwt.decode(token).exp * 1000);
  }

  verifyAccessToken(token) {
    return this.#verify(token, this.accessSecret);
  }

  verifyRefreshToken(token) {
    return this.#verify(token, this.refreshSecret);
  }

  fingerprint(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  #socketSecret() {
    return crypto.createHmac("sha256", this.accessSecret).update("socket-ticket").digest("base64url");
  }

  #verify(token, secret) {
    try {
      return jwt.verify(token, secret);
    } catch (error) {
      if (error.name === "TokenExpiredError") throw new TokenExpiredError();
      throw new InvalidTokenError();
    }
  }
}

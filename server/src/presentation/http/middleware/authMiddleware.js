import { InvalidTokenError } from "../../../domain/errors.js";

/**
 * Requires a valid access token and sets req.user. Failures go to the error handler as 401s. Browsers send
 * the token in `cookie`; a client that is not one may send it as a bearer token instead.
 */
export const createAuthMiddleware = (authUseCases, cookie) => (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader ? authHeader.split(" ")[1] : cookie?.read(req);

  if (!token) return next(new InvalidTokenError(authHeader ? "Token missing" : "Authorization header missing"));

  try {
    req.user = authUseCases.authenticate(token);
    next();
  } catch (error) {
    next(error);
  }
};

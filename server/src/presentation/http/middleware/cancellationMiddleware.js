import {
  CancellationReason,
  CancellationTokenSource,
  runWithCancellation,
} from "../../../application/shared/cancellation.js";

// Methods that only read, where giving up halfway loses nothing.
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Gives every request a cancellation token, like ASP.NET's HttpContext.RequestAborted. It is cancelled
 * when the client goes away before the response is sent, or after `timeoutMs`.
 *
 * Routes reach it as req.cancellationToken and anything they call as currentToken(). For GET requests the
 * database layer also stops by itself. Requests that change data always run to the end unless their code
 * checks the token: a closed tab must not leave a time-in or an approval half recorded.
 *
 * Mount it after the body parser, whose callbacks would otherwise run outside the request's context.
 *
 * @param {Object} [options]
 * @param {number} [options.timeoutMs] 0 (the default) sets no time limit
 */
export const createCancellationMiddleware = ({ timeoutMs = 0 } = {}) => (req, res, next) => {
  const source = new CancellationTokenSource();
  if (timeoutMs > 0) source.cancelAfter(timeoutMs);

  const onClose = () => {
    if (!res.writableFinished) source.cancel(CancellationReason.CLIENT_CLOSED);
    source.dispose();
  };
  // The client may have left while the body was still being read.
  if (res.destroyed) onClose();
  else res.once("close", onClose);

  req.cancellationToken = source.token;
  runWithCancellation(source.token, next, { enforce: SAFE_METHODS.has(req.method) });
};

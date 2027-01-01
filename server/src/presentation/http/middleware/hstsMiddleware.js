// HTTP Strict Transport Security: tells a browser that reached the API over HTTPS to use nothing else for a
// year. Browsers ignore it over plain HTTP, so it is only sent on requests that were secure (behind a proxy
// that needs "trust proxy", see TRUST_PROXY).
export const HSTS_VALUE = "max-age=31536000; includeSubDomains";

export const hstsMiddleware = (req, res, next) => {
  if (req.secure) res.set("Strict-Transport-Security", HSTS_VALUE);
  next();
};

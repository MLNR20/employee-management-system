// Development only: Create React App loads this file itself. It serves the API under "/api" on the web
// app's own address, as the rewrite rule does in production.
const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = (app) => {
  app.use(
    "/api",
    createProxyMiddleware({
      target: process.env.API_PROXY_TARGET || "http://localhost:8080",
      changeOrigin: true,
      pathRewrite: { "^/api": "" },
    })
  );
};

// Cloudflare Worker entry for Rookwise (static assets from ./dist).
// All routing is hash-based, so every request can be served from static files.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};

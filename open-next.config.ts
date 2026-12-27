import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssets from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Televet on Cloudflare Workers.
 * Pages built ahead (articles, legal pages, FAQ, pricing) are stored with the site's static files and read from
 * there: no R2, no KV, nothing billed by use. That store is read-only, so a page built ahead changes with the next
 * publication, not on a timer: there is nothing to refresh in the background, hence the queue that does nothing.
 * Everything that shows live data (home, search, profiles, directory) is rendered on request.
 */
const prebuiltPages: typeof staticAssets = Object.assign(Object.create(staticAssets), {
  // Same store, same name (the publication step recognises it by name and copies the pages built ahead into it).
  // Writing is silently skipped: a page rendered on request has nowhere to be kept, and that is expected here,
  // not an error to log on every request.
  async set() {},
  async delete() {},
});

export default defineCloudflareConfig({
  incrementalCache: prebuiltPages,
  queue: { name: "none", send: async () => {} },
  enableCacheInterception: true,
});

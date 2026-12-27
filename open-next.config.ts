import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Televet on Cloudflare Workers.
 * Pages built ahead (articles, legal pages, FAQ, pricing) are stored with the site's static files and read from
 * there: no R2, no KV, nothing billed by use. That store is read-only, so a page built ahead changes with the next
 * publication, not on a timer: there is nothing to refresh in the background, hence the queue that does nothing.
 * Everything that shows live data (home, search, profiles, directory) is rendered on request.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  queue: { name: "none", send: async () => {} },
  enableCacheInterception: true,
});

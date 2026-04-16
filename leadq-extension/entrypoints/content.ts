import { injectSidePanel } from './content/linkedin';

/**
 * LinkedIn content script — WXT entry-point wrapper.
 *
 * Scraping logic, message handling, and SPA navigation are all handled
 * inside `./content/linkedin.ts`. This file is the thin WXT entry point
 * that matches the relevant LinkedIn URLs and injects the sidebar.
 */
export default defineContentScript({
  matches: [
    'https://www.linkedin.com/in/*',
    'https://www.linkedin.com/search/*',
    'https://www.linkedin.com/company/*',
  ],

  main() {
    // ── Sidebar injection ───────────────────────────────────────────────────
    const inject = () => injectSidePanel();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', inject);
    } else {
      inject();
    }
  },
});

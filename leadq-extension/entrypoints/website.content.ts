/**
 * Website content script — WXT entry-point wrapper.
 *
 * All extraction logic and the pill button live in `./content/website.ts`.
 * This file wires message handling, excludes LinkedIn and Gmail, and injects
 * the clip button on DOMContentLoaded.
 */
import { MESSAGE_TYPES } from '@/src/lib/constants';
import {
  clipPage,
  injectClipButton,
  extractPageText,
  extractPageTitle,
  extractEmails,
  extractPhones,
  getCurrentUrl,
} from './content/website';

export default defineContentScript({
  matches: ['*://*/*'],
  excludeMatches: [
    'https://www.linkedin.com/*',
    'https://mail.google.com/*',
  ],

  main() {
    // ── Message listener ────────────────────────────────────────────────────
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      const { type } = message as { type: string };

      if (type === MESSAGE_TYPES.PING) {
        sendResponse({ active: true });
        return;
      }

      // DO_CLIP from background: return scraped data directly (no loop).
      if (type === MESSAGE_TYPES.DO_CLIP) {
        try {
          sendResponse({
            success: true,
            data: {
              url: getCurrentUrl(),
              page_title: extractPageTitle(),
              raw_text: extractPageText(),
              emails: extractEmails(),
              phones: extractPhones(),
            },
          });
        } catch (err) {
          sendResponse({ success: false, error: String(err) });
        }
        return;
      }

      // CLIP_PAGE from the floating pill button — fire-and-forget.
      if (type === MESSAGE_TYPES.CLIP_PAGE) {
        clipPage()
          .then(() => sendResponse({ success: true }))
          .catch((err: Error) =>
            sendResponse({ success: false, error: err.message }),
          );
        return true; // keep channel open for async response
      }
    });

    // ── Button injection ────────────────────────────────────────────────────
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectClipButton);
    } else {
      injectClipButton();
    }
  },
});

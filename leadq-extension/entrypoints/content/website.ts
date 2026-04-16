/**
 * Website content module — LeadQ universal page clipper.
 *
 * Plain TypeScript module (no defineContentScript). Imported by the WXT
 * entry-point wrapper at `../website.content.ts`.
 *
 * Activates on all URLs except linkedin.com and mail.google.com
 * (exclusions enforced by the WXT entry point).
 */

import { MESSAGE_TYPES } from '@/src/lib/constants';

// ─── Guard constant ───────────────────────────────────────────────────────────

const BUTTON_HOST_ID = 'leadq-clip-host';

// ─── Extraction functions ─────────────────────────────────────────────────────

/** Full visible text of the page, trimmed to 3 000 chars. */
export function extractPageText(): string {
  return (document.body?.innerText ?? '').trim().slice(0, 3000);
}

/** Document title. */
export function extractPageTitle(): string {
  return document.title ?? '';
}

/**
 * All unique e-mail addresses found in the visible page text.
 * Conservative RFC-5321 localpart pattern to minimise false positives.
 */
export function extractEmails(): string[] {
  const text = document.body?.innerText ?? '';
  const matches = text.match(
    /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g,
  );
  return matches ? [...new Set(matches)] : [];
}

/**
 * Phone numbers found in the visible page text.
 * Matches US and international formats (+1 800 555-1234, 07911 123456, etc.).
 * Entries with fewer than 7 digit characters are discarded to reduce noise
 * caused by dates, version numbers, and similar numeric strings.
 */
export function extractPhones(): string[] {
  const text = document.body?.innerText ?? '';
  const raw = text.match(/(\+?[\d\s\-().]{7,15})/g);
  if (!raw) return [];
  const clean = raw
    .map((s) => s.trim())
    .filter((s) => (s.match(/\d/g) ?? []).length >= 7);
  return [...new Set(clean)];
}

/** Current page URL. */
export function getCurrentUrl(): string {
  return window.location.href;
}

// ─── Composite clip action ────────────────────────────────────────────────────

/**
 * Bundles all extracted page data and sends a CLIP_PAGE message to the
 * background service worker via chrome.runtime.sendMessage.
 */
export async function clipPage(): Promise<unknown> {
  const payload = {
    url: getCurrentUrl(),
    page_title: extractPageTitle(),
    raw_text: extractPageText(),
    emails: extractEmails(),
    phones: extractPhones(),
  };
  return chrome.runtime.sendMessage({
    type: MESSAGE_TYPES.CLIP_PAGE,
    payload,
  });
}

// ─── Floating pill button ─────────────────────────────────────────────────────

/**
 * Inject a pill-shaped "Clip with LeadQ" button in the top-right corner.
 *
 * - Hosted inside a closed Shadow DOM; page styles cannot reach it.
 * - BUTTON_HOST_ID guard prevents duplicate injection on SPA navigations.
 * - On click: runs clipPage(), shows a "Saved to LeadQ!" toast for 2.5 s.
 */
export function injectClipButton(): void {
  if (document.getElementById(BUTTON_HOST_ID)) return;

  // ── Host element ──────────────────────────────────────────────────────────
  const host = document.createElement('div');
  host.id = BUTTON_HOST_ID;
  host.style.cssText =
    'position:fixed;top:16px;right:16px;z-index:2147483647;' +
    'display:flex;flex-direction:column;align-items:flex-end;gap:8px;';

  const shadow = host.attachShadow({ mode: 'closed' });

  // ── Design tokens ─────────────────────────────────────────────────────────
  const DARK = '#111827';
  const DARK_HOVER = '#1f2937';
  const WHITE = '#f9fafb';
  const RED = '#dc2626';
  const FONT =
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';

  // LeadQ icon: clock mark inside a circle
  const LOGO_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2.5" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="10"/>' +
    '<polyline points="12 6 12 12 16 14"/>' +
    '</svg>';

  // ── Pill button ───────────────────────────────────────────────────────────
  const btn = document.createElement('button');
  btn.innerHTML = LOGO_SVG + '<span>Clip with LeadQ</span>';
  btn.style.cssText = [
    'all:unset',
    'display:inline-flex',
    'align-items:center',
    'gap:6px',
    'background:' + DARK,
    'color:' + WHITE,
    'font:600 12px/1 ' + FONT,
    'padding:7px 14px',
    'border-radius:9999px',
    'cursor:pointer',
    'box-shadow:0 2px 12px rgba(0,0,0,.35)',
    'transition:background .15s,transform .1s',
    'user-select:none',
    'white-space:nowrap',
    'letter-spacing:.01em',
  ].join(';');

  btn.addEventListener('mouseenter', () => {
    btn.style.background = DARK_HOVER;
    btn.style.transform = 'translateY(-1px)';
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.background = DARK;
    btn.style.transform = '';
  });

  // ── Toast ─────────────────────────────────────────────────────────────────
  const toast = document.createElement('div');
  toast.style.cssText = [
    'background:' + DARK,
    'color:' + WHITE,
    'font:500 12px/1.4 ' + FONT,
    'padding:7px 14px',
    'border-radius:9999px',
    'box-shadow:0 2px 10px rgba(0,0,0,.30)',
    'opacity:0',
    'transform:translateY(-4px)',
    'transition:opacity .2s,transform .2s',
    'pointer-events:none',
    'white-space:nowrap',
  ].join(';');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');

  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const showToast = (msg: string, isError = false): void => {
    toast.textContent = msg;
    toast.style.background = isError ? RED : DARK;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-4px)';
    }, 2500);
  };

  // ── Click handler ─────────────────────────────────────────────────────────
  btn.addEventListener('click', async () => {
    btn.style.pointerEvents = 'none';
    const span = btn.querySelector('span') as HTMLSpanElement;
    span.textContent = 'Saving...';

    try {
      await clipPage();
      showToast('Saved to LeadQ!');
    } catch {
      showToast('Error — try again', true);
    } finally {
      span.textContent = 'Clip with LeadQ';
      btn.style.pointerEvents = '';
    }
  });

  shadow.appendChild(toast);
  shadow.appendChild(btn);
  document.body.appendChild(host);
}

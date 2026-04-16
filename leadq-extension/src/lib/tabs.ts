// ── getCurrentTab ─────────────────────────────────────────────────────────────

/**
 * Retrieve the currently focused tab in the current browser window.
 *
 * @returns The active {@link chrome.tabs.Tab} object.
 * @throws {Error} When no active tab can be found (e.g. during service-worker
 *   startup before any window is open).
 *
 * @example
 * const tab = await getCurrentTab();
 * console.log(tab.url); // 'https://www.linkedin.com/in/jane-doe'
 */
export async function getCurrentTab(): Promise<chrome.tabs.Tab> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab) {
    throw new Error('No active tab found');
  }
  return tab;
}

// ── isLinkedInProfile ─────────────────────────────────────────────────────────

/**
 * Returns `true` when `url` points to a LinkedIn **personal profile** page
 * (`linkedin.com/in/<username>`).
 *
 * Company pages (`/company/…`), job postings (`/jobs/…`), and all other
 * LinkedIn URLs return `false`.
 *
 * @param url - Absolute URL string to test.
 *
 * @example
 * isLinkedInProfile('https://www.linkedin.com/in/jane-doe');   // true
 * isLinkedInProfile('https://www.linkedin.com/company/acme');  // false
 * isLinkedInProfile('https://acme.com');                       // false
 */
export function isLinkedInProfile(url: string): boolean {
  try {
    const { hostname, pathname } = new URL(url);
    const isLinkedIn =
      hostname === 'www.linkedin.com' || hostname === 'linkedin.com';
    return isLinkedIn && pathname.startsWith('/in/');
  } catch {
    return false;
  }
}

// ── isCompanyWebsite ──────────────────────────────────────────────────────────

/**
 * Returns `true` when `url` looks like a company website that is worth
 * researching — i.e. a valid `http`/`https` URL that is neither LinkedIn
 * nor Gmail.
 *
 * Excluded hostnames:
 * - Any subdomain of `linkedin.com` (profile pages, company pages, feed, …)
 * - `mail.google.com` (Gmail)
 *
 * @param url - Absolute URL string to test.
 *
 * @example
 * isCompanyWebsite('https://acme.com');             // true
 * isCompanyWebsite('https://app.hubspot.com');      // true
 * isCompanyWebsite('https://www.linkedin.com/in/x'); // false
 * isCompanyWebsite('https://mail.google.com/mail'); // false
 * isCompanyWebsite('file:///etc/hosts');            // false
 */
export function isCompanyWebsite(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    if (hostname === 'mail.google.com') return false;
    if (hostname.endsWith('linkedin.com') || hostname === 'linkedin.com') return false;
    return true;
  } catch {
    return false;
  }
}

// ── Message types ─────────────────────────────────────────────────────────────

/**
 * All message types used for communication between the popup, background
 * service worker, and content scripts.
 *
 * Use these values as the `type` field of every {@link MessageEnvelope}.
 */
export enum MESSAGE_TYPES {
  /** Scrape a LinkedIn profile page via the LinkedIn content script. */
  SCRAPE_LINKEDIN = 'SCRAPE_LINKEDIN',
  /** Clip the current page (dispatched from popup → background → content). */
  CLIP_PAGE = 'CLIP_PAGE',
  /** Trigger AI enrichment for a staged lead. */
  ENRICH_LEAD = 'ENRICH_LEAD',
  /** Trigger company research for a URL. */
  RESEARCH_COMPANY = 'RESEARCH_COMPANY',
  /** Health-check: background responds with `{ ok: true }`. */
  PING = 'PING',
  // ── Internal / backward-compat ──────────────────────────────────────────────
  /** Internal: background → content script to perform the actual DOM scrape. */
  DO_CLIP = 'DO_CLIP',
  /** Internal: popup requests `{ title, url }` of the active tab. */
  GET_PAGE_META = 'GET_PAGE_META',
  /** Background → popup: auto-enrichment completed for a lead. */
  ENRICHMENT_COMPLETE = 'ENRICHMENT_COMPLETE',
  /** Background → popup: progress step during the enrich/promote/research chain. */
  ENRICH_PROGRESS = 'ENRICH_PROGRESS',
}

// ── Message envelope ──────────────────────────────────────────────────────────

/**
 * Type-safe wrapper sent across every `runtime.sendMessage` / `tabs.sendMessage`
 * call in the extension.
 *
 * @template P - Shape of the `payload` field. Defaults to `unknown`.
 */
export interface MessageEnvelope<P = unknown> {
  /** One of the {@link MESSAGE_TYPES} enum values (or an ad-hoc string). */
  type: MESSAGE_TYPES | string;
  /** Optional data accompanying the message. */
  payload?: P;
}

// ── sendMessage ───────────────────────────────────────────────────────────────

/**
 * Send a message to the extension's background service worker and await the
 * response.
 *
 * Wraps `browser.runtime.sendMessage` with type-safe envelopes and converts
 * Chrome's opaque `lastError` into a proper `Error` instance so callers can
 * use standard `try/catch`.
 *
 * @template T  - Expected shape of the response value.
 * @param type  - Message type from {@link MESSAGE_TYPES} (or a plain string).
 * @param payload - Optional data to include in the envelope.
 * @returns A promise that resolves to the response cast as `T`.
 *
 * @throws {Error} When the background does not respond or returns an error.
 *
 * @example
 * const meta = await sendMessage<{ title: string; url: string }>(MESSAGE_TYPES.GET_PAGE_META);
 */
export async function sendMessage<T = unknown>(
  type: MESSAGE_TYPES | string,
  payload?: unknown,
): Promise<T> {
  const envelope: MessageEnvelope = { type, payload };
  try {
    const response = await browser.runtime.sendMessage(envelope);
    return response as T;
  } catch (err) {
    // Chrome wraps errors in a generic object; normalise to a real Error.
    const message =
      err instanceof Error
        ? err.message
        : typeof err === 'string'
          ? err
          : `sendMessage(${type}) failed`;
    throw new Error(message);
  }
}

// ── onMessage ─────────────────────────────────────────────────────────────────

/**
 * Register a persistent listener for messages sent to this script via
 * `runtime.sendMessage` or `tabs.sendMessage`.
 *
 * **Important**: if the `handler` responds asynchronously it **must** return
 * `true` to keep the message channel open until `sendResponse` is called.
 *
 * @param handler - Callback receiving the typed envelope, sender metadata, and
 *   a `sendResponse` function.
 *
 * @example
 * onMessage((msg, _sender, reply) => {
 *   if (msg.type === MESSAGE_TYPES.PING) {
 *     reply({ ok: true });
 *   }
 * });
 */
export function onMessage(
  handler: (
    message: MessageEnvelope,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ) => void | boolean,
): void {
  browser.runtime.onMessage.addListener(handler as Parameters<typeof browser.runtime.onMessage.addListener>[0]);
}

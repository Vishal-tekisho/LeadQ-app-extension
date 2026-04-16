import { BACKEND_URL, MESSAGE_TYPES } from '@/src/lib/constants';
import {
  getAuthToken,
  saveStagedLeads,
  saveSettings,
  getSettings,
} from '@/src/lib/storage';
import type { StagedLead } from '@/src/types';

// ─── API helper ───────────────────────────────────────────────────────────────

/**
 * POST JSON to the LeadQ backend and return the parsed response body.
 *
 * Throws a typed Error for every failure scenario:
 * - Network / DNS failure   → `'Backend unreachable'`
 * - HTTP 4xx                → `response.detail` from the JSON error body
 * - HTTP 5xx                → `'Server error'`
 */
async function apiPost<T>(
  endpoint: string,
  payload: unknown,
  token: string,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BACKEND_URL + endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Backend unreachable');
  }

  if (!res.ok) {
    // Try to surface the backend's detail message for any error status
    try {
      const body = (await res.json()) as { detail?: unknown };
      let msg: string;
      if (typeof body.detail === 'string') {
        msg = body.detail;
      } else if (body.detail && typeof (body.detail as { message?: string }).message === 'string') {
        msg = (body.detail as { message: string }).message;
      } else if (body.detail != null) {
        // Pydantic validation errors come back as an array — stringify so the real
        // cause is visible instead of the generic 'Server error' fallback.
        msg = JSON.stringify(body.detail);
      } else {
        msg = res.status >= 500 ? 'Server error' : `HTTP ${res.status}`;
      }
      throw new Error(msg);
    } catch (inner) {
      // SyntaxError means the body was not valid JSON (e.g. a plain HTML 500 page).
      if (inner instanceof SyntaxError) {
        throw new Error(res.status >= 500 ? 'Server error' : `HTTP ${res.status}`);
      }
      if (inner instanceof Error) throw inner;
      throw new Error(res.status >= 500 ? 'Server error' : `HTTP ${res.status}`);
    }
  }

  return res.json() as Promise<T>;
}

// ─── Badge helper ─────────────────────────────────────────────────────────────

const BADGE_KEY = 'leadq:badge_count';

async function incrementBadge(): Promise<void> {
  const stored = await chrome.storage.local.get(BADGE_KEY);
  const count = ((stored[BADGE_KEY] as number | undefined) ?? 0) + 1;
  await chrome.storage.local.set({ [BADGE_KEY]: count });
  chrome.action.setBadgeText({ text: String(count) });
  chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });
}

// ─── Error normalisation ──────────────────────────────────────────────────────

function errorResponse(err: unknown): { success: false; error: string } {
  const msg = err instanceof Error ? err.message : String(err);
  return { success: false, error: msg };
}

// ─── Auto-enrich queue ──────────────────────────────────────────────────────

const enrichQueue: StagedLead[] = [];
let isProcessingQueue = false;

async function processEnrichQueue(): Promise<void> {
  if (isProcessingQueue || enrichQueue.length === 0) return;
  isProcessingQueue = true;

  while (enrichQueue.length > 0) {
    const lead = enrichQueue[0];
    try {
      const token = await getAuthToken();
      if (!token) {
        enrichQueue.shift();
        continue;
      }
      const enrichment = await apiPost<unknown>(
        '/api/v1/enrich',
        { lead },
        token,
      );

      // Persist enrichment result
      await chrome.storage.local.set({ [`enrichment_${lead.id}`]: enrichment });

      // Notify popup (may not be open — swallow the error)
      try {
        await chrome.runtime.sendMessage({
          type: MESSAGE_TYPES.ENRICHMENT_COMPLETE,
          leadId: lead.id,
          enrichment,
        });
      } catch {
        // popup closed — ignore
      }

      // Desktop notification
      const notifMessage = [lead.name, lead.company]
        .filter(Boolean)
        .join(' from ');
      chrome.notifications.create(`leadq-enrich-${lead.id}`, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon48.svg'),
        title: 'LeadQ — Lead Enriched',
        message: `${notifMessage} is ready`,
      });
    } catch (err) {
      console.error('[LeadQ] Auto-enrich failed for', lead.id, err);
    }
    enrichQueue.shift();
  }

  isProcessingQueue = false;
}

async function maybeEnqueue(lead: StagedLead): Promise<void> {
  const settings = (await getSettings()) as { autoEnrich?: boolean };
  if (settings.autoEnrich === true) {
    enrichQueue.push(lead);
    void processEnrichQueue();
  }
}

// ─── Background entry point ───────────────────────────────────────────────────

export default defineBackground(() => {
  // ── onInstalled: bootstrap storage + badge ──────────────────────────────
  chrome.runtime.onInstalled.addListener(async () => {
    chrome.action.setBadgeText({ text: '0' });
    chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });
    await chrome.storage.local.set({ [BADGE_KEY]: 0 });
    await saveStagedLeads([]);
    await saveSettings({ autoEnrich: false });
  });

  // ── Message router ──────────────────────────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const { type, payload } = message as { type: string; payload: unknown };

    // ─ PING ──────────────────────────────────────────────────────────────
    if (type === MESSAGE_TYPES.PING) {
      sendResponse({ active: true });
      return; // synchronous — no `return true` needed
    }

    // ─ GET_PAGE_META (popup: active tab title + url) ──────────────────────
    if (type === MESSAGE_TYPES.GET_PAGE_META) {
      chrome.tabs
        .query({ active: true, currentWindow: true })
        .then(([tab]) => sendResponse({ title: tab?.title ?? '', url: tab?.url ?? '' }));
      return true;
    }

    // ─ SCRAPE_LINKEDIN ────────────────────────────────────────────────────
    if (type === MESSAGE_TYPES.SCRAPE_LINKEDIN) {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        try {
          // Ask the LinkedIn content script for the scraped profile data.
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (!tab?.id) throw new Error('No active tab found');
          const scraped = await chrome.tabs.sendMessage(tab.id, {
            type: MESSAGE_TYPES.SCRAPE_LINKEDIN,
          }) as { success: boolean; data?: unknown; error?: string };
          if (!scraped.success) throw new Error(scraped.error ?? 'Scrape failed');

          // Save directly as a staged lead (LinkedIn data already has the right field names).
          const staged = await apiPost<StagedLead>('/api/v1/extension/leads', scraped.data, token);
          await incrementBadge();
          await maybeEnqueue(staged);
          sendResponse({ success: true, lead: staged });
        } catch (err) {
          sendResponse(errorResponse(err));
        }
      })();
      return true;
    }

    // ─ CLIP_PAGE ─────────────────────────────────────────────────────────
    if (type === MESSAGE_TYPES.CLIP_PAGE) {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        try {
          type PageData = {
            url?: string;
            page_title?: string;
            raw_text?: string;
            emails?: string[];
            phones?: string[];
          };

          // If payload has no url it was sent by the popup (empty payload).
          // Ask the active tab's website content script for the page data.
          let pageData = payload as PageData;
          if (!pageData.url) {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (!tab?.id) throw new Error('No active tab found');
            const res = await chrome.tabs.sendMessage(tab.id, {
              type: MESSAGE_TYPES.DO_CLIP,
            }) as { success: boolean; data?: PageData; error?: string };
            if (!res.success) throw new Error(res.error ?? 'Content scrape failed');
            pageData = res.data!;
          }

          // Ask backend to extract structured fields via LLM/regex.
          type ClippedLead = {
            extracted_name?: string | null;
            extracted_email?: string | null;
            extracted_company?: string | null;
            extracted_phone?: string | null;
            source_url?: string | null;
            raw_text?: string | null;
            page_title?: string | null;
          };
          const clipped = await apiPost<ClippedLead>('/api/v1/leads/clip', {
            url: pageData.url,
            page_title: pageData.page_title,
            raw_text: pageData.raw_text,
          }, token);

          // Map ClippedLead → StagedLeadCreate (different field names).
          // Fall back to content-script extracted emails/phones when the LLM missed them.
          const stagedPayload = {
            name: clipped.extracted_name ?? clipped.page_title ?? 'Unknown',
            email: clipped.extracted_email ?? pageData.emails?.[0] ?? null,
            company: clipped.extracted_company ?? null,
            phone: clipped.extracted_phone ?? pageData.phones?.[0] ?? null,
            source_url: clipped.source_url ?? pageData.url,
            source: 'website',
            raw_data: {
              raw_text: clipped.raw_text,
              emails: pageData.emails,
              phones: pageData.phones,
            },
          };

          const staged = await apiPost<StagedLead>('/api/v1/extension/leads', stagedPayload, token);
          await incrementBadge();
          await maybeEnqueue(staged);
          sendResponse({ success: true, lead: staged });
        } catch (err) {
          sendResponse(errorResponse(err));
        }
      })();
      return true;
    }

    // ─ ENRICH_LEAD ───────────────────────────────────────────────────────
    if (type === MESSAGE_TYPES.ENRICH_LEAD) {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        const lead = (payload as { lead: StagedLead }).lead;

        /** Fire-and-forget progress notification to the popup. */
        function notifyStep(step: 1 | 2 | 3): void {
          try {
            chrome.runtime.sendMessage({ type: MESSAGE_TYPES.ENRICH_PROGRESS, step });
          } catch { /* popup may be closed */ }
        }

        try {
          // ── Step 1: AI enrichment ────────────────────────────────────────
          notifyStep(1);
          const enrichment = await apiPost<unknown>(
            '/api/v1/enrich',
            {
              name: lead.name,
              title: lead.title ?? null,
              company: lead.company ?? null,
              location: lead.location ?? null,
              linkedin_url: lead.linkedin_url ?? '',
            },
            token,
          );

          // ── Step 2: Promote staged lead → create CRM contact ─────────────
          // Only attempt promotion when the lead has a DB id (side panel may
          // pass a StagedLeadCreate without an id).
          notifyStep(2);
          let contactId: string | undefined;
          if (lead.id) {
            try {
              const contact = await apiPost<{ id: string }>(
                `/api/v1/extension/leads/${lead.id}/promote`,
                {},
                token,
              );
              contactId = contact.id;
            } catch (err) {
              // Already promoted: use lead.id as sentinel so the UI still shows
              // the "Saved to CRM" badge.
              if (err instanceof Error && err.message.includes('already promoted')) {
                contactId = lead.id;
              }
              // Any other promote failure is non-fatal — the AI enrichment result
              // from Step 1 must still reach the popup even if the CRM write fails.
            }
          }

          // ── Step 3: Company research (best-effort, non-fatal) ────────────
          // LinkedIn profile URLs always return 403 from the server-side scraper,
          // so skip them and only research if a non-LinkedIn URL is available.
          const isLinkedInUrl = (u?: string | null) =>
            !!u && u.includes('linkedin.com');
          const researchUrl =
            !isLinkedInUrl(lead.source_url) ? lead.source_url
            : !isLinkedInUrl(lead.linkedin_url) ? lead.linkedin_url
            : null;
          let research: unknown = null;
          if (researchUrl) {
            notifyStep(3);
            try {
              research = await apiPost<unknown>(
                '/api/v1/research/company/url',
                { url: researchUrl },
                token,
              );
            } catch {
              // Research is optional — a failed scrape should not block results
            }
          }

          sendResponse({ success: true, enrichment, research, contactId });
        } catch (err) {
          sendResponse(errorResponse(err));
        }
      })();
      return true;
    }

    // ─ RESEARCH_COMPANY ──────────────────────────────────────────────────
    if (type === MESSAGE_TYPES.RESEARCH_COMPANY) {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        try {
          const url = (payload as { url: string }).url;
          const result = await apiPost<unknown>(
            '/api/v1/research/company/url',
            { url },
            token,
          );
          sendResponse({ success: true, result });
        } catch (err) {
          sendResponse(errorResponse(err));
        }
      })();
      return true;
    }

    // NEW: LINKEDIN_PAGE_DATA — store scraped page context, notify popup ──────
    if (type === 'LINKEDIN_PAGE_DATA') {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        const p = payload as {
          pageType?: string;
          personData?: unknown;
          companyData?: unknown;
          peopleList?: unknown[];
        };
        await chrome.storage.local.set({
          linkedin_current_page: {
            pageType: p.pageType ?? 'other',
            personData: p.personData ?? null,
            companyData: p.companyData ?? null,
            peopleList: p.peopleList ?? [],
            timestamp: Date.now(),
          },
        });
        // Notify popup / sidebar (may not be open — swallow the error)
        try {
          await chrome.runtime.sendMessage({ type: 'PAGE_DATA_UPDATED' });
        } catch { /* popup not open */ }
        sendResponse({ success: true });
      })();
      return true;
    }

    // NEW: REVEAL_CONTACT — call backend to reveal email/phone for a profile ──
    if (type === 'REVEAL_CONTACT') {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        const p = payload as {
          linkedin_url: string;
          name?: string;
          company?: string;
          title?: string;
        };
        try {
          const result = await apiPost<{
            email: string | null;
            phone: string | null;
            email_confidence: 'high' | 'medium' | 'low';
            credits_remaining: number;
          }>('/api/v1/leads/reveal', {
            linkedin_url: p.linkedin_url,
            name: p.name,
            company: p.company,
            title: p.title,
          }, token);

          await chrome.storage.local.set({ credits_remaining: result.credits_remaining });

          // Broadcast credit update (may not be received if nothing is listening)
          try {
            chrome.runtime.sendMessage({
              type: 'CREDITS_UPDATED',
              credits: result.credits_remaining,
            });
          } catch { /* ignore */ }

          sendResponse({
            success: true,
            email: result.email,
            phone: result.phone,
            email_confidence: result.email_confidence,
            credits_remaining: result.credits_remaining,
          });
        } catch (err: unknown) {
          const status = (err as { status?: number }).status;
          if (status === 402) {
            sendResponse({ success: false, error: 'insufficient_credits' });
          } else {
            sendResponse(errorResponse(err));
          }
        }
      })();
      return true;
    }

    // NEW: BULK_SAVE_LEADS — save multiple people to staged leads in one call ─
    if (type === 'BULK_SAVE_LEADS') {
      (async () => {
        const token = await getAuthToken();
        if (!token) {
          sendResponse({ success: false, error: 'Not authenticated' });
          return;
        }
        const p = payload as { leads: unknown[] };
        try {
          const result = await apiPost<{ saved: number; failed: number }>(
            '/api/v1/extension/leads/bulk',
            { leads: p.leads },
            token,
          );
          // Update badge with cumulative capture count
          const stored = await chrome.storage.local.get('capture_count');
          const newCount = ((stored['capture_count'] as number | undefined) ?? 0) + result.saved;
          await chrome.storage.local.set({ capture_count: newCount });
          chrome.action.setBadgeText({ text: String(newCount) });
          sendResponse({ success: true, saved: result.saved, failed: result.failed });
        } catch (err) {
          sendResponse(errorResponse(err));
        }
      })();
      return true;
    }

    // NEW: REQUEST_PAGE_DATA — tell the active-tab content script to re-scrape ─
    if (type === 'REQUEST_PAGE_DATA') {
      (async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) {
          sendResponse({ success: false, error: 'No active tab' });
          return;
        }
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'REQUEST_PAGE_DATA' });
          sendResponse({ success: true });
        } catch {
          sendResponse({ success: false, error: 'Content script not ready' });
        }
      })();
      return true;
    }

    // ─ Unknown ────────────────────────────────────────────────────────────
    sendResponse({ error: `Unknown message type: ${type}` });
  });
});


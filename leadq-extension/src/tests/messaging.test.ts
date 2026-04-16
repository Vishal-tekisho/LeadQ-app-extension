import { describe, it, expect, vi, beforeEach } from "vitest";
import { MESSAGE_TYPES } from "@/src/lib/messaging";
import { isLinkedInProfile, isCompanyWebsite } from "@/src/lib/tabs";

// -- sendMessage ----------------------------------------------------------------
// The sendMessage helper wraps `browser.runtime.sendMessage`.
// WXT's auto-generated `browser` global is not available in jsdom so we
// stub it directly on globalThis before importing the module.

const mockSend = vi.fn().mockResolvedValue({ ok: true });

beforeEach(() => {
  vi.clearAllMocks();
  mockSend.mockResolvedValue({ ok: true });
  Object.defineProperty(globalThis, "browser", {
    value: { runtime: { sendMessage: mockSend } },
    writable: true,
    configurable: true,
  });
});

describe("sendMessage", () => {
  it("calls browser.runtime.sendMessage with the correct type", async () => {
    // Dynamic import ensures the browser stub is in place before the module executes
    const { sendMessage } = await import("@/src/lib/messaging");
    await sendMessage(MESSAGE_TYPES.PING);
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ type: MESSAGE_TYPES.PING })
    );
  });

  it("forwards payload inside the envelope", async () => {
    const { sendMessage } = await import("@/src/lib/messaging");
    await sendMessage(MESSAGE_TYPES.ENRICH_LEAD, { lead: { id: "x" } });
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        type: MESSAGE_TYPES.ENRICH_LEAD,
        payload: expect.objectContaining({ lead: { id: "x" } }),
      })
    );
  });
});

// -- isLinkedInProfile ----------------------------------------------------------

describe("isLinkedInProfile", () => {
  it("returns true for linkedin.com/in/* URL", () => {
    expect(isLinkedInProfile("https://www.linkedin.com/in/john")).toBe(true);
  });

  it("returns true for linkedin.com (no www) /in/* URL", () => {
    expect(isLinkedInProfile("https://linkedin.com/in/jane-doe")).toBe(true);
  });

  it("returns false for LinkedIn feed URL", () => {
    expect(isLinkedInProfile("https://www.linkedin.com/feed")).toBe(false);
  });

  it("returns false for LinkedIn company page", () => {
    expect(isLinkedInProfile("https://www.linkedin.com/company/acme")).toBe(false);
  });

  it("returns false for a non-LinkedIn URL", () => {
    expect(isLinkedInProfile("https://acme.com/team/john")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isLinkedInProfile("")).toBe(false);
  });
});

// -- isCompanyWebsite -----------------------------------------------------------

describe("isCompanyWebsite", () => {
  it("returns true for a regular company HTTPS URL", () => {
    expect(isCompanyWebsite("https://somecompany.com")).toBe(true);
  });

  it("returns true for a subdomain of a company", () => {
    expect(isCompanyWebsite("https://app.hubspot.com")).toBe(true);
  });

  it("returns false for a LinkedIn profile URL", () => {
    expect(isCompanyWebsite("https://www.linkedin.com/in/x")).toBe(false);
  });

  it("returns false for a LinkedIn company page", () => {
    expect(isCompanyWebsite("https://linkedin.com/company/acme")).toBe(false);
  });

  it("returns false for Gmail", () => {
    expect(isCompanyWebsite("https://mail.google.com/mail")).toBe(false);
  });

  it("returns false for non-http protocols", () => {
    expect(isCompanyWebsite("file:///etc/hosts")).toBe(false);
    expect(isCompanyWebsite("ftp://files.example.com")).toBe(false);
  });

  it("returns false for invalid strings", () => {
    expect(isCompanyWebsite("not-a-url")).toBe(false);
  });
});

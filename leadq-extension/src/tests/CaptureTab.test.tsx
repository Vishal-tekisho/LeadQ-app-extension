import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CaptureTab } from "@/src/components/tabs/CaptureTab";
import { useLeadQStore } from "@/src/store/useLeadQStore";
import type { StagedLead } from "@/src/types";
import { mockChrome } from "./_mocks_/chrome";

// -- Fixtures -------------------------------------------------------------------

const FAKE_LINKEDIN_URL = "https://www.linkedin.com/in/alice";
const FAKE_OTHER_URL    = "https://acme.com/about";

const STAGED_LEAD: StagedLead = {
  id: "lead-1",
  user_id: "u1",
  name: "Alice Smith",
  company: "Acme",
  linkedin_url: FAKE_LINKEDIN_URL,
  source: "linkedin",
  promoted: false,
  created_at: new Date().toISOString(),
};

// -- Reset store before each test -----------------------------------------------

beforeEach(() => {
  useLeadQStore.setState({
    token: null,
    user: null,
    isAuthenticated: false,
    stagedLeads: [],
    currentLead: null,
    enrichments: {},
    isLoading: false,
    activeTab: "capture",
    error: null,
  });
});

// -- Helpers --------------------------------------------------------------------

function renderCapture() {
  return render(<CaptureTab />);
}

// -- Tests ----------------------------------------------------------------------

describe("CaptureTab", () => {
  it("renders LinkedIn capture banner on linkedin.com/in/* URL", async () => {
    mockChrome.tabs.query.mockImplementation((_q, cb) => { if (cb) cb([{ url: FAKE_LINKEDIN_URL, title: "Alice" }]); return Promise.resolve([{ url: FAKE_LINKEDIN_URL }]); });
    renderCapture();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /capture linkedin profile/i })).toBeInTheDocument();
    });
  });

  it("renders clip banner on non-LinkedIn URLs", async () => {
    mockChrome.tabs.query.mockImplementation((_q, cb) => { if (cb) cb([{ url: FAKE_OTHER_URL, title: "Acme" }]); return Promise.resolve([{ url: FAKE_OTHER_URL }]); });
    renderCapture();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /clip this page/i })).toBeInTheDocument();
    });
  });

  it("capture button click sends SCRAPE_LINKEDIN when on LinkedIn profile", async () => {
    mockChrome.tabs.query.mockImplementation((_q, cb) => { if (cb) cb([{ url: FAKE_LINKEDIN_URL, title: "Alice" }]); return Promise.resolve([{ url: FAKE_LINKEDIN_URL }]); });
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, lead: STAGED_LEAD });

    renderCapture();

    // Wait for URL detection
    const captureBtn = await screen.findByRole("button", { name: /capture/i });
    fireEvent.click(captureBtn);

    await waitFor(() => {
      expect(mockChrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ type: "SCRAPE_LINKEDIN" })
      );
    });
  });

  it("capture button click sends CLIP_PAGE when not on LinkedIn", async () => {
    mockChrome.tabs.query.mockImplementation((_q, cb) => { if (cb) cb([{ url: FAKE_OTHER_URL, title: "Acme" }]); return Promise.resolve([{ url: FAKE_OTHER_URL }]); });
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, lead: STAGED_LEAD });

    renderCapture();

    const captureBtn = await screen.findByRole("button", { name: /clip/i });
    fireEvent.click(captureBtn);

    await waitFor(() => {
      expect(mockChrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ type: "CLIP_PAGE" })
      );
    });
  });

  it("success response adds lead to recent captures list", async () => {
    mockChrome.tabs.query.mockImplementation((_q, cb) => { if (cb) cb([{ url: FAKE_LINKEDIN_URL }]); return Promise.resolve([{ url: FAKE_LINKEDIN_URL }]); });
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, lead: STAGED_LEAD });

    renderCapture();

    const captureBtn = await screen.findByRole("button", { name: /capture/i });
    fireEvent.click(captureBtn);

    await waitFor(() => {
      expect(screen.getByText("Alice Smith")).toBeInTheDocument();
    });
  });

  it("renders empty state when no staged leads", async () => {
    mockChrome.tabs.query.mockImplementation((_q, cb) => { if (cb) cb([{ url: FAKE_LINKEDIN_URL }]); return Promise.resolve([{ url: FAKE_LINKEDIN_URL }]); });
    renderCapture();
    await waitFor(() => {
      expect(screen.getByText(/no leads captured yet/i)).toBeInTheDocument();
    });
  });
});

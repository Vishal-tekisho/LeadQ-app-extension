import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { EnrichTab } from "@/src/components/tabs/EnrichTab";
import { useLeadQStore } from "@/src/store/useLeadQStore";
import type { StagedLead, EnrichmentResult } from "@/src/types";
import { mockChrome } from "./_mocks_/chrome";

// -- Fixtures -------------------------------------------------------------------

const LEAD: StagedLead = {
  id: "lead-1",
  user_id: "u1",
  name: "Alice Smith",
  company: "Acme",
  linkedin_url: "https://linkedin.com/in/alice",
  source: "linkedin",
  promoted: false,
  created_at: new Date().toISOString(),
};

const ENRICHMENT: EnrichmentResult = {
  lead_id: "lead-1",
  personalized_intro: "Alice is a top salesperson at Acme.",
  icebreaker: "I noticed you work at Acme",
  lead_summary: ["Drives revenue", "Team player", "Tech savvy"],
  suggested_subject_line: "Re: Acme partnership",
};

// -- Reset store ----------------------------------------------------------------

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
  // Mock clipboard
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

// -- Tests ----------------------------------------------------------------------

describe("EnrichTab", () => {
  it("shows empty state when no leads in store", () => {
    render(<EnrichTab />);
    expect(screen.getByText(/capture a lead first/i)).toBeInTheDocument();
  });

  it("populates lead selector from store", () => {
    useLeadQStore.setState({ stagedLeads: [LEAD] });
    render(<EnrichTab />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
    expect(screen.getByText(/alice smith/i)).toBeInTheDocument();
  });

  it("Enrich button is present when a lead is selected", () => {
    useLeadQStore.setState({ stagedLeads: [LEAD] });
    render(<EnrichTab />);
    expect(screen.getByRole("button", { name: /enrich/i })).toBeInTheDocument();
  });

  it("clicking Enrich sends ENRICH_LEAD message with lead payload", async () => {
    useLeadQStore.setState({ stagedLeads: [LEAD] });
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, result: ENRICHMENT });

    render(<EnrichTab />);
    fireEvent.click(screen.getByRole("button", { name: /enrich/i }));

    await waitFor(() => {
      expect(mockChrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "ENRICH_LEAD",
          payload: expect.objectContaining({ lead: expect.objectContaining({ id: "lead-1" }) }),
        })
      );
    });
  });

  it("success response renders the 4 result cards", async () => {
    useLeadQStore.setState({ stagedLeads: [LEAD] });
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, result: ENRICHMENT });

    render(<EnrichTab />);
    fireEvent.click(screen.getByRole("button", { name: /enrich/i }));

    await waitFor(() => {
      expect(screen.getByText(/personalized intro/i)).toBeInTheDocument();
      expect(screen.getByText(/icebreaker/i)).toBeInTheDocument();
      expect(screen.getByText(/lead summary/i)).toBeInTheDocument();
      expect(screen.getByText(/subject line/i)).toBeInTheDocument();
    });
  });

  it("CopyButton click triggers clipboard write", async () => {
    useLeadQStore.setState({ stagedLeads: [LEAD], enrichments: { "lead-1": ENRICHMENT } });

    render(<EnrichTab />);

    // Wait for result cards from cache
    await waitFor(() => {
      expect(screen.getByText(/personalized intro/i)).toBeInTheDocument();
    });

    const copyBtns = screen.getAllByTitle("Copy");
    fireEvent.click(copyBtns[0]);

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
  });

  it("cached enrichment renders without firing API call", async () => {
    useLeadQStore.setState({ stagedLeads: [LEAD], enrichments: { "lead-1": ENRICHMENT } });

    render(<EnrichTab />);

    await waitFor(() => {
      expect(screen.getByText(/personalized intro/i)).toBeInTheDocument();
    });

    // sendMessage should NOT have been called (result loaded from cache)
    expect(mockChrome.runtime.sendMessage).not.toHaveBeenCalled();
  });
});

import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResearchTab } from "@/src/components/tabs/ResearchTab";
import { useLeadQStore } from "@/src/store/useLeadQStore";
import type { CompanyIntel } from "@/src/types";
import { mockChrome } from "./_mocks_/chrome";

// -- Fixtures -------------------------------------------------------------------

const FULL_INTEL: CompanyIntel = {
  url: "https://acme.com",
  company_name: "Acme Corp",
  industry: "SaaS",
  value_proposition: "We help teams ship faster.",
  key_products: ["Product A", "Product B"],
  tech_stack_hints: ["React", "Node.js"],
  employee_size_estimate: "50-200",
};

const PARTIAL_INTEL: CompanyIntel = {
  url: "https://acme.com",
  company_name: "Acme Corp",
  key_products: [],
  tech_stack_hints: [],
};

// -- Reset ----------------------------------------------------------------------

beforeEach(() => {
  useLeadQStore.setState({
    token: null, user: null, isAuthenticated: false,
    stagedLeads: [], currentLead: null, enrichments: {},
    isLoading: false, activeTab: "capture", error: null,
  });
  // Return non-LinkedIn URL so ResearchTab pre-fills it
  mockChrome.tabs.query.mockImplementation((_query, callback) => {
    const result = [{ url: "https://acme.com", title: "Acme" }];
    if (typeof callback === "function") callback(result);
    return Promise.resolve(result);
  });
});

// -- Tests ----------------------------------------------------------------------

describe("ResearchTab", () => {
  it("pre-fills URL input from current tab on mount", async () => {
    render(<ResearchTab />);
    await waitFor(() => {
      expect(screen.getByRole("textbox")).toHaveValue("https://acme.com");
    });
  });

  it("shows inline error for invalid URL", async () => {
    mockChrome.tabs.query.mockResolvedValue([{ url: "", title: "" }]);
    render(<ResearchTab />);

    const input = await screen.findByRole("textbox");
    await userEvent.clear(input);
    await userEvent.type(input, "not-a-url");

    fireEvent.click(screen.getByRole("button", { name: /research/i }));

    await waitFor(() => {
      expect(screen.getByText(/valid url/i)).toBeInTheDocument();
    });
  });

  it("sends RESEARCH_COMPANY message with URL on submit", async () => {
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, result: FULL_INTEL });
    render(<ResearchTab />);

    fireEvent.click(await screen.findByRole("button", { name: /research/i }));

    await waitFor(() => {
      expect(mockChrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "RESEARCH_COMPANY",
          payload: expect.objectContaining({ url: "https://acme.com" }),
        })
      );
    });
  });

  it("renders company name and sections on successful result", async () => {
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, result: FULL_INTEL });
    render(<ResearchTab />);

    fireEvent.click(await screen.findByRole("button", { name: /research/i }));

    await waitFor(() => {
      expect(screen.getByText("Acme Corp")).toBeInTheDocument();
      expect(screen.getByText(/value proposition/i)).toBeInTheDocument();
    });
  });

  it("shows yellow partial result warning for sparse response", async () => {
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: true, result: PARTIAL_INTEL });
    render(<ResearchTab />);

    fireEvent.click(await screen.findByRole("button", { name: /research/i }));

    await waitFor(() => {
      expect(screen.getByText(/limited data/i)).toBeInTheDocument();
    });
  });

  it("shows red error card and retry button on failure", async () => {
    mockChrome.runtime.sendMessage.mockResolvedValue({ success: false, error: "Server error" });
    render(<ResearchTab />);

    fireEvent.click(await screen.findByRole("button", { name: /research/i }));

    await waitFor(() => {
      expect(screen.getByText(/server error/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
    });
  });
});

import { describe, it, expect, beforeEach } from "vitest";
import { useLeadQStore } from "@/src/store/useLeadQStore";
import type { StagedLead, EnrichmentResult, User } from "@/src/types";

// -- Fixtures -------------------------------------------------------------------

const LEAD1: StagedLead = {
  id: "lead-1",
  user_id: "u1",
  name: "Alice Smith",
  company: "Acme",
  linkedin_url: "https://linkedin.com/in/alice",
  source: "linkedin",
  promoted: false,
  created_at: new Date().toISOString(),
};

const LEAD2: StagedLead = {
  id: "lead-2",
  user_id: "u1",
  name: "Bob Jones",
  company: "Beta",
  linkedin_url: "https://linkedin.com/in/bob",
  source: "website",
  promoted: false,
  created_at: new Date().toISOString(),
};

const ENRICHMENT: EnrichmentResult = {
  lead_id: "lead-1",
  personalized_intro: "Alice is a ...",
  icebreaker: "I noticed you work at Acme",
  lead_summary: ["Point A", "Point B", "Point C"],
  suggested_subject_line: "Re: Acme",
};

const USER: User = {
  id: "user-1",
  email: "alice@example.com",
  first_name: "Alice",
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

// -- Lead slice -----------------------------------------------------------------

describe("Lead slice", () => {
  it("setCurrentLead updates currentLead in state", () => {
    useLeadQStore.getState().setCurrentLead(LEAD1);
    expect(useLeadQStore.getState().currentLead).toEqual(LEAD1);
  });

  it("setCurrentLead can be set to null", () => {
    useLeadQStore.getState().setCurrentLead(LEAD1);
    useLeadQStore.getState().setCurrentLead(null);
    expect(useLeadQStore.getState().currentLead).toBeNull();
  });

  it("addStagedLead prepends new lead to front of array", () => {
    useLeadQStore.getState().addStagedLead(LEAD1);
    useLeadQStore.getState().addStagedLead(LEAD2);
    const { stagedLeads } = useLeadQStore.getState();
    expect(stagedLeads).toHaveLength(2);
    expect(stagedLeads[0].id).toBe("lead-2"); // most recent first
    expect(stagedLeads[1].id).toBe("lead-1");
  });

  it("clearStagedLeads empties array and resets currentLead", () => {
    useLeadQStore.getState().addStagedLead(LEAD1);
    useLeadQStore.getState().setCurrentLead(LEAD1);
    useLeadQStore.getState().clearStagedLeads();
    expect(useLeadQStore.getState().stagedLeads).toHaveLength(0);
    expect(useLeadQStore.getState().currentLead).toBeNull();
  });
});

// -- Enrichment slice -----------------------------------------------------------

describe("Enrichment slice", () => {
  it("setEnrichment stores result keyed by leadId", () => {
    useLeadQStore.getState().setEnrichment("lead-1", ENRICHMENT);
    expect(useLeadQStore.getState().enrichments["lead-1"]).toEqual(ENRICHMENT);
  });

  it("getEnrichmentForLead returns correct enrichment", () => {
    useLeadQStore.getState().setEnrichment("lead-1", ENRICHMENT);
    const result = useLeadQStore.getState().getEnrichmentForLead("lead-1");
    expect(result).toEqual(ENRICHMENT);
  });

  it("getEnrichmentForLead returns undefined for unknown id", () => {
    expect(useLeadQStore.getState().getEnrichmentForLead("unknown")).toBeUndefined();
  });

  it("setEnrichment does not overwrite other enrichments", () => {
    const other: EnrichmentResult = { ...ENRICHMENT, lead_id: "lead-2" };
    useLeadQStore.getState().setEnrichment("lead-1", ENRICHMENT);
    useLeadQStore.getState().setEnrichment("lead-2", other);
    expect(useLeadQStore.getState().enrichments["lead-1"]).toEqual(ENRICHMENT);
    expect(useLeadQStore.getState().enrichments["lead-2"]).toEqual(other);
  });
});

// -- UI slice -------------------------------------------------------------------

describe("UI slice", () => {
  it("setError stores error message", () => {
    useLeadQStore.getState().setError("Something failed");
    expect(useLeadQStore.getState().error).toBe("Something failed");
  });

  it("clearError resets error to null", () => {
    useLeadQStore.getState().setError("Something failed");
    useLeadQStore.getState().clearError();
    expect(useLeadQStore.getState().error).toBeNull();
  });

  it("setActiveTab updates activeTab", () => {
    useLeadQStore.getState().setActiveTab("enrich");
    expect(useLeadQStore.getState().activeTab).toBe("enrich");
  });
});

// -- Auth slice -----------------------------------------------------------------

describe("Auth slice", () => {
  it("setAuth stores token and user, sets isAuthenticated true", () => {
    useLeadQStore.getState().setAuth("tok-123", USER);
    const { token, user, isAuthenticated } = useLeadQStore.getState();
    expect(token).toBe("tok-123");
    expect(user).toEqual(USER);
    expect(isAuthenticated).toBe(true);
  });

  it("clearAuth resets token, user and isAuthenticated", () => {
    useLeadQStore.getState().setAuth("tok-123", USER);
    useLeadQStore.getState().clearAuth();
    const { token, user, isAuthenticated } = useLeadQStore.getState();
    expect(token).toBeNull();
    expect(user).toBeNull();
    expect(isAuthenticated).toBe(false);
  });
});

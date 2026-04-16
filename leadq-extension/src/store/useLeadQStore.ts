import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import type {
  User,
  StagedLead,
  EnrichmentResult,
  ActiveTab,
  LinkedInPageType,
  ScrapedPerson,
  ScrapedCompany,
  RevealStatus,
} from '../types';

// ── Chrome storage adapter ────────────────────────────────────────────────────
// Implements the StateStorage interface so zustand/persist can read/write
// chrome.storage.local. All calls are wrapped in try/catch so the store works
// in non-extension environments (e.g. unit tests with jsdom).

const chromeStorageAdapter: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      const result = await chrome.storage.local.get(name);
      return (result[name] as string) ?? null;
    } catch {
      return null;
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    try {
      await chrome.storage.local.set({ [name]: value });
    } catch {}
  },
  removeItem: async (name: string): Promise<void> => {
    try {
      await chrome.storage.local.remove(name);
    } catch {}
  },
};

// ── Store interface ───────────────────────────────────────────────────────────

interface LeadQStore {
  // ── Auth slice ──────────────────────────────────────────────────────────────
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  setAuth: (token: string, user: User | null) => void;
  clearAuth: () => void;

  // ── Lead slice ──────────────────────────────────────────────────────────────
  stagedLeads: StagedLead[];
  currentLead: StagedLead | null;
  setCurrentLead: (lead: StagedLead | null) => void;
  addStagedLead: (lead: StagedLead) => void;
  clearStagedLeads: () => void;

  // ── Enrichment slice ────────────────────────────────────────────────────────
  enrichments: Record<string, EnrichmentResult>;
  setEnrichment: (leadId: string, result: EnrichmentResult) => void;
  getEnrichmentForLead: (leadId: string) => EnrichmentResult | undefined;

  // ── UI slice ────────────────────────────────────────────────────────────────
  isLoading: boolean;
  activeTab: ActiveTab;
  error: string | null;
  setLoading: (loading: boolean) => void;
  setActiveTab: (tab: ActiveTab) => void;
  setError: (msg: string | null) => void;
  clearError: () => void;

  // ── LinkedIn context slice ──────────────────────────────────────────────────
  linkedInPageType: LinkedInPageType | null;
  linkedInPersonData: ScrapedPerson | null;
  linkedInCompanyData: ScrapedCompany | null;
  linkedInPeopleList: ScrapedPerson[];
  selectedPeopleUrls: string[];
  setLinkedInPageType: (type: LinkedInPageType) => void;
  setLinkedInPersonData: (person: ScrapedPerson | null) => void;
  setLinkedInCompanyData: (company: ScrapedCompany | null) => void;
  setLinkedInPeopleList: (people: ScrapedPerson[]) => void;
  togglePersonSelection: (profile_url: string) => void;
  selectAllPeople: () => void;
  deselectAllPeople: () => void;
  clearLinkedInContext: () => void;

  // ── Email/Phone reveal slice ────────────────────────────────────────────────
  revealedEmails: Record<string, string>;
  revealedPhones: Record<string, string>;
  revealStatus: Record<string, RevealStatus>;
  setRevealStatus: (profile_url: string, status: RevealStatus) => void;
  setRevealedEmail: (profile_url: string, email: string) => void;
  setRevealedPhone: (profile_url: string, phone: string) => void;
  getRevealStatus: (profile_url: string) => RevealStatus;
  getRevealedEmail: (profile_url: string) => string | undefined;

  // ── Credits slice ───────────────────────────────────────────────────────────
  creditsRemaining: number | null;
  creditsLoading: boolean;
  setCredits: (n: number) => void;
  decrementCredits: (by?: number) => void;
  setCreditsLoading: (bool: boolean) => void;

  // ── Sidebar UI slice ────────────────────────────────────────────────────────
  sidebarExpanded: boolean;
  sidebarActiveTab: 'person' | 'company';
  peopleSearchQuery: string;
  peopleListFilter: 'new' | 'suggested' | 'all';
  setSidebarExpanded: (bool: boolean) => void;
  toggleSidebar: () => void;
  setSidebarActiveTab: (tab: 'person' | 'company') => void;
  setPeopleSearchQuery: (query: string) => void;
  setPeopleListFilter: (filter: 'new' | 'suggested' | 'all') => void;
}

// ── Shape persisted to chrome.storage.local ───────────────────────────────────

type PersistedState = Pick<
  LeadQStore,
  'token' | 'user' | 'isAuthenticated' | 'stagedLeads'
>;

// ── Store ─────────────────────────────────────────────────────────────────────

export const useLeadQStore = create<LeadQStore>()(
  persist(
    (set, get) => ({
      // ── Auth slice ──────────────────────────────────────────────────────────
      token: null,
      user: null,
      isAuthenticated: false,

      setAuth: (token, user) => {
        // Write raw token to chrome.storage.local so the background SW can read it
        try { chrome.storage.local.set({ 'leadq:auth_token': token }); } catch {}
        set({ token, user, isAuthenticated: true });
      },

      clearAuth: () => {
        try { chrome.storage.local.remove('leadq:auth_token'); } catch {}
        set({ token: null, user: null, isAuthenticated: false });
      },

      // ── Lead slice ──────────────────────────────────────────────────────────
      stagedLeads: [],
      currentLead: null,

      setCurrentLead: (lead) => set({ currentLead: lead }),

      addStagedLead: (lead) =>
        set((state) => ({ stagedLeads: [lead, ...state.stagedLeads] })),

      clearStagedLeads: () => set({ stagedLeads: [], currentLead: null }),

      // ── Enrichment slice ────────────────────────────────────────────────────
      enrichments: {},

      setEnrichment: (leadId, result) =>
        set((state) => ({
          enrichments: { ...state.enrichments, [leadId]: result },
        })),

      getEnrichmentForLead: (leadId) => get().enrichments[leadId],

      // ── UI slice ────────────────────────────────────────────────────────────
      isLoading: false,
      activeTab: 'capture',
      error: null,

      setLoading: (loading) => set({ isLoading: loading }),

      setActiveTab: (tab) => set({ activeTab: tab }),

      setError: (msg) => set({ error: msg }),

      clearError: () => set({ error: null }),

      // ── LinkedIn context slice ────────────────────────────────────────────
      linkedInPageType: null,
      linkedInPersonData: null,
      linkedInCompanyData: null,
      linkedInPeopleList: [],
      selectedPeopleUrls: [],

      setLinkedInPageType: (type) => set({ linkedInPageType: type }),

      setLinkedInPersonData: (person) => set({ linkedInPersonData: person }),

      setLinkedInCompanyData: (company) => set({ linkedInCompanyData: company }),

      setLinkedInPeopleList: (people) => set({ linkedInPeopleList: people }),

      togglePersonSelection: (profile_url) =>
        set((state) => {
          const already = state.selectedPeopleUrls.includes(profile_url);
          return {
            selectedPeopleUrls: already
              ? state.selectedPeopleUrls.filter((u) => u !== profile_url)
              : [...state.selectedPeopleUrls, profile_url],
          };
        }),

      selectAllPeople: () =>
        set((state) => ({
          selectedPeopleUrls: state.linkedInPeopleList.map((p) => p.profile_url),
        })),

      deselectAllPeople: () => set({ selectedPeopleUrls: [] }),

      clearLinkedInContext: () =>
        set({
          linkedInPageType: null,
          linkedInPersonData: null,
          linkedInCompanyData: null,
          linkedInPeopleList: [],
          selectedPeopleUrls: [],
        }),

      // ── Email/Phone reveal slice ──────────────────────────────────────────
      revealedEmails: {},
      revealedPhones: {},
      revealStatus: {},

      setRevealStatus: (profile_url, status) =>
        set((state) => ({
          revealStatus: { ...state.revealStatus, [profile_url]: status },
        })),

      setRevealedEmail: (profile_url, email) =>
        set((state) => ({
          revealedEmails: { ...state.revealedEmails, [profile_url]: email },
        })),

      setRevealedPhone: (profile_url, phone) =>
        set((state) => ({
          revealedPhones: { ...state.revealedPhones, [profile_url]: phone },
        })),

      getRevealStatus: (profile_url) =>
        get().revealStatus[profile_url] ?? 'idle',

      getRevealedEmail: (profile_url) => get().revealedEmails[profile_url],

      // ── Credits slice ─────────────────────────────────────────────────────
      creditsRemaining: null,
      creditsLoading: false,

      setCredits: (n) => set({ creditsRemaining: n }),

      decrementCredits: (by = 1) =>
        set((state) => ({
          creditsRemaining:
            state.creditsRemaining !== null
              ? Math.max(0, state.creditsRemaining - by)
              : null,
        })),

      setCreditsLoading: (bool) => set({ creditsLoading: bool }),

      // ── Sidebar UI slice ──────────────────────────────────────────────────
      sidebarExpanded: false,
      sidebarActiveTab: 'person',
      peopleSearchQuery: '',
      peopleListFilter: 'all',

      setSidebarExpanded: (bool) => set({ sidebarExpanded: bool }),

      toggleSidebar: () =>
        set((state) => ({ sidebarExpanded: !state.sidebarExpanded })),

      setSidebarActiveTab: (tab) => set({ sidebarActiveTab: tab }),

      setPeopleSearchQuery: (query) => set({ peopleSearchQuery: query }),

      setPeopleListFilter: (filter) => set({ peopleListFilter: filter }),
    }),
    {
      name: 'leadq-store',
      storage: createJSONStorage(() => chromeStorageAdapter),
      // Only persist auth + staged leads; enrichments and UI state are ephemeral
      partialize: (state): PersistedState => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        stagedLeads: state.stagedLeads,
      }),
    },
  ),
);

import React, { useEffect, useState } from 'react';
import { Crosshair, Sparkles, Building2, LogOut } from 'lucide-react';
import { useLeadQStore } from '@/src/store/useLeadQStore';
import { MESSAGE_TYPES } from '@/src/lib/constants';
import { CaptureTab } from '@/src/components/tabs/CaptureTab';
import { EnrichTab } from '@/src/components/tabs/EnrichTab';
import { ResearchTab } from '@/src/components/tabs/ResearchTab';
import { LoginForm } from '@/src/components/auth/LoginForm';
import { SignupForm } from '@/src/components/auth/SignupForm';
import type { ActiveTab, EnrichmentResult } from '@/src/types';

// ── Tab config ────────────────────────────────────────────────────────────────

const TABS: { id: ActiveTab; label: string; Icon: React.ElementType }[] = [
  { id: 'capture',  label: 'Capture',  Icon: Crosshair },
  { id: 'enrich',   label: 'Enrich',   Icon: Sparkles  },
  { id: 'research', label: 'Research', Icon: Building2 },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function truncateUrl(url: string | null, max = 35): string {
  if (!url) return '';
  const clean = url.replace(/^https?:\/\//, '');
  return clean.length > max ? clean.slice(0, max) + '…' : clean;
}

// ── App ───────────────────────────────────────────────────────────────────────

function App() {
  const isAuthenticated    = useLeadQStore((s) => s.isAuthenticated);
  const isLoading          = useLeadQStore((s) => s.isLoading);
  const error              = useLeadQStore((s) => s.error);
  const activeTab          = useLeadQStore((s) => s.activeTab);
  const setActiveTab       = useLeadQStore((s) => s.setActiveTab);
  const clearError         = useLeadQStore((s) => s.clearError);
  const clearAuth          = useLeadQStore((s) => s.clearAuth);
  const user               = useLeadQStore((s) => s.user);
  const linkedInPageType   = useLeadQStore((s) => s.linkedInPageType);
  const linkedInPeopleList = useLeadQStore((s) => s.linkedInPeopleList);

  const [pageUrl, setPageUrl]       = useState<string | null>(null);
  const [authView, setAuthView]     = useState<'login' | 'signup'>('login');
  const [signupEmail, setSignupEmail] = useState('');

  // Fetch the current tab URL once on mount
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      setPageUrl(tab?.url ?? null);
    });
  }, []);

  // Load initial LinkedIn context and credits from storage on mount
  useEffect(() => {
    chrome.storage.local.get(['linkedin_current_page', 'credits_remaining'], (data) => {
      const store = useLeadQStore.getState();
      if (data.linkedin_current_page) {
        const page = data.linkedin_current_page as Record<string, unknown>;
        const age = Date.now() - ((page.timestamp as number) ?? 0);
        if (age < 5 * 60 * 1000) {
          store.setLinkedInPageType(page.pageType as import('@/src/types').LinkedInPageType);
          store.setLinkedInPersonData((page.personData ?? null) as import('@/src/types').ScrapedPerson | null);
          store.setLinkedInCompanyData((page.companyData ?? null) as import('@/src/types').ScrapedCompany | null);
          store.setLinkedInPeopleList((page.peopleList ?? []) as import('@/src/types').ScrapedPerson[]);
        }
      }
      if (typeof data.credits_remaining === 'number') {
        store.setCredits(data.credits_remaining);
      }
    });
  }, []);

  // Unified message listener — handles all background broadcasts
  useEffect(() => {
    const handler = (msg: { type: string; leadId?: string; enrichment?: EnrichmentResult; credits?: number }) => {
      const store = useLeadQStore.getState();
      if (msg.type === MESSAGE_TYPES.ENRICHMENT_COMPLETE && msg.leadId && msg.enrichment) {
        store.setEnrichment(msg.leadId, msg.enrichment);
      }
      if (msg.type === 'CREDITS_UPDATED' && typeof msg.credits === 'number') {
        store.setCredits(msg.credits);
      }
      if (msg.type === 'PAGE_DATA_UPDATED') {
        chrome.storage.local.get('linkedin_current_page', (data) => {
          const page = data.linkedin_current_page as Record<string, unknown> | undefined;
          if (!page) return;
          store.setLinkedInPageType(page.pageType as import('@/src/types').LinkedInPageType);
          store.setLinkedInPersonData((page.personData ?? null) as import('@/src/types').ScrapedPerson | null);
          store.setLinkedInCompanyData((page.companyData ?? null) as import('@/src/types').ScrapedCompany | null);
          store.setLinkedInPeopleList((page.peopleList ?? []) as import('@/src/types').ScrapedPerson[]);
        });
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  // Auto-clear error toast after 3 s
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(clearError, 3000);
    return () => clearTimeout(t);
  }, [error, clearError]);

  return (
    <div className="relative flex h-[580px] w-[400px] flex-col overflow-hidden bg-gray-900 text-white">

      {/* ── Green loading bar (top, non-overlay) ─────────────────────────── */}
      {isLoading && (
        <div className="absolute left-0 right-0 top-0 z-10 h-[3px] animate-pulse bg-green-500" />
      )}

      {/* ── Header (48 px) ──────────────────────────────────────────────── */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-gray-700 px-4">
        <span className="text-sm font-bold tracking-wide text-green-400">LeadQ</span>

        {isAuthenticated ? (
          <div className="flex items-center gap-2">
            <span className="max-w-[180px] truncate text-xs text-gray-400">
              {user?.first_name ?? truncateUrl(pageUrl)}
            </span>
            <button
              onClick={() => clearAuth()}
              title="Sign out"
              className="rounded p-1 text-gray-500 transition-colors hover:text-red-400"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-xs text-gray-500">Not signed in</span>
        )}
      </header>

      {/* ── Auth gate ───────────────────────────────────────────────────── */}
      {!isAuthenticated ? (
        <main className="flex-1 overflow-y-auto">
          {authView === 'login' ? (
            <LoginForm
              onSwitchToSignup={(email) => {
                setSignupEmail(email ?? '');
                setAuthView('signup');
              }}
            />
          ) : (
            <SignupForm
              initialEmail={signupEmail}
              onSwitchToLogin={() => setAuthView('login')}
            />
          )}
        </main>
      ) : (
        <>
          {/* ── Content area ────────────────────────────────────────── */}
          <main className="flex-1 overflow-y-auto">
            {activeTab === 'capture'  && <CaptureTab />}
            {activeTab === 'enrich'   && <EnrichTab />}
            {activeTab === 'research' && <ResearchTab />}
          </main>

          {/* ── Bottom tab bar (56 px) ──────────────────────────────── */}
          <nav className="flex h-14 shrink-0 border-t border-gray-700">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={[
                  'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors',
                  activeTab === id
                    ? 'border-t-2 border-green-500 text-green-400'
                    : 'text-gray-500 hover:text-gray-300',
                ].join(' ')}
                aria-current={activeTab === id ? 'page' : undefined}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" />
                  {id === 'capture' && linkedInPageType === 'search' && linkedInPeopleList.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-green-500 text-white text-[9px] rounded-full w-3.5 h-3.5 flex items-center justify-center">
                      {linkedInPeopleList.length > 9 ? '9+' : linkedInPeopleList.length}
                    </span>
                  )}
                </span>
                {label}
              </button>
            ))}
          </nav>
        </>
      )}

      {/* ── Error toast (auto-dismissed after 3 s) ──────────────────────── */}
      {error && (
        <div
          role="alert"
          className="absolute bottom-16 left-3 right-3 z-20 rounded bg-red-600 px-3 py-2 text-xs text-white shadow-lg"
        >
          {error}
        </div>
      )}
    </div>
  );
}

export default App;


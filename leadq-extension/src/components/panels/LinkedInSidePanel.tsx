import React, { useEffect } from 'react';
import { ChevronLeft, RefreshCw, Settings, X, User, Building } from 'lucide-react';
import { useLeadQStore } from '@/src/store/useLeadQStore';
import { APP_VERSION } from '@/src/lib/constants';
import { CreditsIndicator } from '@/src/components/sidebar/CreditsIndicator';
import { PersonTab } from '@/src/components/sidebar/PersonTab';
import { CompanyTab } from '@/src/components/sidebar/CompanyTab';
import type { LinkedInPageType, ScrapedPerson, ScrapedCompany } from '@/src/types';

interface PageDataPayload {
  pageType?: LinkedInPageType;
  personData?: ScrapedPerson | null;
  companyData?: ScrapedCompany | null;
  peopleList?: ScrapedPerson[];
}

export function LinkedInSidePanel() {
  const expanded            = useLeadQStore((s) => s.sidebarExpanded);
  const toggleSidebar       = useLeadQStore((s) => s.toggleSidebar);
  const activeTab           = useLeadQStore((s) => s.sidebarActiveTab);
  const setSidebarActiveTab = useLeadQStore((s) => s.setSidebarActiveTab);
  const credits             = useLeadQStore((s) => s.creditsRemaining);

  // Store hydration actions
  const setLinkedInPageType    = useLeadQStore((s) => s.setLinkedInPageType);
  const setLinkedInPersonData  = useLeadQStore((s) => s.setLinkedInPersonData);
  const setLinkedInCompanyData = useLeadQStore((s) => s.setLinkedInCompanyData);
  const setLinkedInPeopleList  = useLeadQStore((s) => s.setLinkedInPeopleList);

  // Listen for page-data updates pushed from the content script / background
  useEffect(() => {
    const listener = (msg: { type: string }) => {
      if (msg.type !== 'PAGE_DATA_UPDATED' && msg.type !== 'LINKEDIN_PAGE_DATA') return;
      chrome.storage.local.get('linkedin_current_page', (result) => {
        const page = result['linkedin_current_page'] as PageDataPayload | undefined;
        if (!page) return;
        if (page.pageType) setLinkedInPageType(page.pageType);
        setLinkedInPersonData(page.personData ?? null);
        setLinkedInCompanyData(page.companyData ?? null);
        setLinkedInPeopleList(page.peopleList ?? []);
      });
    };

    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [setLinkedInPageType, setLinkedInPersonData, setLinkedInCompanyData, setLinkedInPeopleList]);

  return (
    <div className="flex items-stretch h-full">

      {/* ── COLLAPSED TAB — always visible ─────────────────────────────────── */}
      <div
        role="button"
        tabIndex={0}
        onClick={toggleSidebar}
        onKeyDown={(e) => e.key === 'Enter' && toggleSidebar()}
        aria-label={expanded ? 'Collapse LeadQ sidebar' : 'Expand LeadQ sidebar'}
        className={[
          'flex flex-col items-center justify-center w-[40px] cursor-pointer select-none',
          'bg-green-600 hover:bg-green-500 transition-colors py-4 gap-2',
          expanded ? 'rounded-l-none' : 'rounded-l-xl',
        ].join(' ')}
        style={{ minHeight: '140px' }}
      >
        <div className="w-5 h-5 bg-white rounded-sm flex items-center justify-center">
          <span className="text-green-600 font-black text-xs">L</span>
        </div>
        <span
          className="text-white text-[10px] font-semibold tracking-widest"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          LeadQ
        </span>
        <ChevronLeft
          className={[
            'w-3 h-3 text-white transition-transform',
            expanded ? 'rotate-180' : 'rotate-0',
          ].join(' ')}
          aria-hidden="true"
        />
      </div>

      {/* ── EXPANDED PANEL ──────────────────────────────────────────────────── */}
      <div
        className={[
          'flex flex-col bg-gray-900 border-l border-gray-700',
          'overflow-hidden transition-all duration-200 ease-in-out',
          expanded ? 'w-[340px]' : 'w-0',
        ].join(' ')}
        style={{ maxHeight: '85vh' }}
      >
        {expanded && (
          <>
            {/* HEADER */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-gray-700 bg-gray-900 flex-shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <div className="w-4 h-4 bg-green-500 rounded-sm flex items-center justify-center">
                    <span className="text-white font-black text-[9px]">L</span>
                  </div>
                  <span className="text-white font-semibold text-xs">LeadQ</span>
                </div>
                <CreditsIndicator credits={credits} />
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => chrome.runtime.sendMessage({ type: 'REQUEST_PAGE_DATA' })}
                  className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
                  title="Refresh data"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => chrome.runtime.openOptionsPage()}
                  className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
                  title="Settings"
                >
                  <Settings className="w-3 h-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="p-1 rounded hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
                  title="Close"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* TAB BAR */}
            <div className="flex border-b border-gray-700 flex-shrink-0">
              {(['person', 'company'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSidebarActiveTab(tab)}
                  className={[
                    'flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors',
                    activeTab === tab
                      ? 'bg-gray-800 text-white border-b-2 border-green-500'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800',
                  ].join(' ')}
                >
                  {tab === 'person'
                    ? <User className="w-3 h-3" aria-hidden="true" />
                    : <Building className="w-3 h-3" aria-hidden="true" />}
                  {tab === 'person' ? 'Person' : 'Company'}
                </button>
              ))}
            </div>

            {/* TAB CONTENT — scrollable */}
            <div className="flex-1 overflow-y-auto flex flex-col scrollbar-thin scrollbar-thumb-gray-700">
              {activeTab === 'person' ? <PersonTab /> : <CompanyTab />}
            </div>

            {/* FOOTER */}
            <div className="flex-shrink-0 border-t border-gray-700 px-3 py-1.5 flex items-center justify-between bg-gray-900">
              <span className="text-[10px] text-gray-600">LeadQ v{APP_VERSION}</span>
              <button
                type="button"
                onClick={() =>
                  chrome.tabs.create({
                    url: `chrome-extension://${chrome.runtime.id}/popup.html`,
                  })
                }
                className="text-[10px] text-green-500 hover:text-green-400 transition-colors"
              >
                Open full view →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default LinkedInSidePanel;

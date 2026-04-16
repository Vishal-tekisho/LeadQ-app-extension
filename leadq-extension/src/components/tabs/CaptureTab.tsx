import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Loader2, UserPlus, Users, Building, Scissors } from 'lucide-react';
import { MESSAGE_TYPES } from '../../lib/constants';
import { useLeadQStore } from '../../store/useLeadQStore';
import { api } from '../../lib/api';
import { Badge } from '../ui/Badge';
import type { StagedLead, StagedLeadCreate, LinkedInPageType, ScrapedPerson, ScrapedCompany } from '../../types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  const secs = Math.floor((Date.now() - Date.parse(iso)) / 1000);
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  return `${Math.floor(secs / 3600)}h ago`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name[0] ?? '?').toUpperCase();
}

const SOURCE_BADGE = {
  linkedin: 'linkedin',
  website:  'website',
  manual:   'manual',
} as const;

// ── Message response shape ────────────────────────────────────────────────────

interface CaptureResponse {
  success: boolean;
  lead?: StagedLead;
  error?: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CaptureTab() {
  // ── Store ──────────────────────────────────────────────────────────────────
  const stagedLeads    = useLeadQStore((s) => s.stagedLeads);
  const addStagedLead  = useLeadQStore((s) => s.addStagedLead);
  const setCurrentLead = useLeadQStore((s) => s.setCurrentLead);
  const setActiveTab   = useLeadQStore((s) => s.setActiveTab);
  const setLoading     = useLeadQStore((s) => s.setLoading);
  const setGlobalError = useLeadQStore((s) => s.setError);

  // LinkedIn context
  const linkedInPageType      = useLeadQStore((s) => s.linkedInPageType);
  const linkedInPersonData    = useLeadQStore((s) => s.linkedInPersonData);
  const linkedInCompanyData   = useLeadQStore((s) => s.linkedInCompanyData);
  const linkedInPeopleList    = useLeadQStore((s) => s.linkedInPeopleList);
  const setLinkedInPageType   = useLeadQStore((s) => s.setLinkedInPageType);
  const setLinkedInPersonData  = useLeadQStore((s) => s.setLinkedInPersonData);
  const setLinkedInCompanyData = useLeadQStore((s) => s.setLinkedInCompanyData);
  const setLinkedInPeopleList  = useLeadQStore((s) => s.setLinkedInPeopleList);

  // ── Local: context loading ────────────────────────────────────────────────
  const [contextLoading, setContextLoading] = useState(true);

  useEffect(() => {
    chrome.storage.local.get('linkedin_current_page', (data) => {
      const page = data.linkedin_current_page as Record<string, unknown> | undefined;
      if (page && typeof page.timestamp === 'number') {
        const ageMs = Date.now() - (page.timestamp as number);
        if (ageMs < 5 * 60 * 1000) {
          setLinkedInPageType(page.pageType as LinkedInPageType);
          setLinkedInPersonData((page.personData ?? null) as ScrapedPerson | null);
          setLinkedInCompanyData((page.companyData ?? null) as ScrapedCompany | null);
          setLinkedInPeopleList((page.peopleList ?? []) as ScrapedPerson[]);
        }
      }
      setContextLoading(false);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Local: capture LinkedIn profile ──────────────────────────────────────
  const [captureLoading, setCaptureLoading] = useState(false);
  const [captureSuccess, setCaptureSuccess] = useState(false);
  const [captureError,   setCaptureError]   = useState<string | null>(null);

  const handleCaptureLinkedIn = async () => {
    setCaptureLoading(true);
    setLoading(true);
    setCaptureError(null);
    setCaptureSuccess(false);
    try {
      const res = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.SCRAPE_LINKEDIN,
        payload: {},
      }) as CaptureResponse;
      if (!res?.success) throw new Error(res?.error ?? 'Capture failed');
      if (res.lead) {
        addStagedLead(res.lead);
        setCurrentLead(res.lead);
        setActiveTab('enrich');
      }
      setCaptureSuccess(true);
      setTimeout(() => setCaptureSuccess(false), 2500);
    } catch (err) {
      const msg = (err as Error).message;
      setCaptureError(msg);
      setGlobalError(msg);
    } finally {
      setCaptureLoading(false);
      setLoading(false);
    }
  };

  // ── Local: clip page ──────────────────────────────────────────────────────
  const [clipLoading, setClipLoading] = useState(false);
  const [clipSuccess, setClipSuccess] = useState(false);
  const [clipError,   setClipError]   = useState<string | null>(null);

  const handleClipPage = async () => {
    setClipLoading(true);
    setLoading(true);
    setClipError(null);
    setClipSuccess(false);
    try {
      const res = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.CLIP_PAGE,
        payload: {},
      }) as CaptureResponse;
      if (!res?.success) throw new Error(res?.error ?? 'Clip failed');
      if (res.lead) {
        addStagedLead(res.lead);
        setCurrentLead(res.lead);
        setActiveTab('enrich');
      }
      setClipSuccess(true);
      setTimeout(() => setClipSuccess(false), 2500);
    } catch (err) {
      const msg = (err as Error).message;
      setClipError(msg);
      setGlobalError(msg);
    } finally {
      setClipLoading(false);
      setLoading(false);
    }
  };

  // ── Local: research company ───────────────────────────────────────────────
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError,   setResearchError]   = useState<string | null>(null);

  const handleResearchCompany = async () => {
    const url = linkedInCompanyData?.company_linkedin_url ?? linkedInCompanyData?.website;
    if (!url) return;
    setResearchLoading(true);
    setLoading(true);
    setResearchError(null);
    try {
      const res = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.RESEARCH_COMPANY,
        payload: { url },
      }) as { success: boolean; error?: string };
      if (!res?.success) throw new Error(res?.error ?? 'Research failed');
      setActiveTab('research');
    } catch (err) {
      const msg = (err as Error).message;
      setResearchError(msg);
      setGlobalError(msg);
    } finally {
      setResearchLoading(false);
      setLoading(false);
    }
  };

  // ── Local: manual form ────────────────────────────────────────────────────
  const [showForm,    setShowForm]    = useState(false);
  const [formName,    setFormName]    = useState('');
  const [formCo,      setFormCo]      = useState('');
  const [formTitle,   setFormTitle]   = useState('');
  const [formEmail,   setFormEmail]   = useState('');
  const [formLi,      setFormLi]      = useState('');
  const [formNotes,   setFormNotes]   = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formSuccess, setFormSuccess] = useState(false);
  const [formError,   setFormError]   = useState<string | null>(null);

  const handleManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setFormLoading(true);
    setFormError(null);
    setFormSuccess(false);
    try {
      const payload: StagedLeadCreate = {
        name:         formName.trim(),
        company:      formCo.trim()    || undefined,
        title:        formTitle.trim() || undefined,
        email:        formEmail.trim() || undefined,
        linkedin_url: formLi.trim()    || undefined,
        source:       'manual',
        raw_data:     formNotes.trim() ? { notes: formNotes.trim() } : undefined,
      };
      const { data } = await api.post<StagedLead>('/api/v1/extension/leads', payload);
      addStagedLead(data);
      setFormSuccess(true);
      setFormName(''); setFormCo(''); setFormTitle('');
      setFormEmail(''); setFormLi(''); setFormNotes('');
      setTimeout(() => setFormSuccess(false), 2500);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setFormLoading(false);
    }
  };

  // ── Recent captures ────────────────────────────────────────────────────────
  const recent = stagedLeads.slice(0, 5);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4 p-4">

      {/* ── LinkedIn context banner ────────────────────────────────────── */}
      {contextLoading ? (
        <div className="h-16 animate-pulse rounded-lg bg-gray-800" />
      ) : linkedInPageType === 'profile' && linkedInPersonData ? (
        <div className="bg-gray-800 border border-green-600/30 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            <span className="text-[11px] text-green-400 font-medium">LinkedIn Profile Detected</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-xs font-medium text-white overflow-hidden shrink-0">
              {linkedInPersonData.profile_image ? (
                <img src={linkedInPersonData.profile_image} alt="" className="w-full h-full object-cover" />
              ) : (
                getInitials(linkedInPersonData.name)
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-white font-medium truncate">{linkedInPersonData.name}</p>
              <p className="text-[11px] text-gray-400 truncate">{linkedInPersonData.title}</p>
            </div>
          </div>
        </div>
      ) : linkedInPageType === 'search' ? (
        <div className="bg-gray-800 border border-blue-600/30 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            <span className="text-[11px] text-blue-400 font-medium">LinkedIn Search Detected</span>
          </div>
          <p className="text-xs text-gray-300">{linkedInPeopleList.length} people found on this page</p>
          <button
            onClick={() => { /* sidebar hint — no action needed in popup */ }}
            className="text-[11px] text-blue-400 mt-1 hover:underline"
          >
            Use the sidebar to select and save →
          </button>
        </div>
      ) : linkedInPageType === 'company' && linkedInCompanyData ? (
        <div className="bg-gray-800 border border-purple-600/30 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
            <span className="text-[11px] text-purple-400 font-medium">LinkedIn Company Page Detected</span>
          </div>
          <p className="text-xs text-white font-medium">{linkedInCompanyData.company_name}</p>
          <p className="text-[11px] text-gray-400">
            {[linkedInCompanyData.industry, linkedInCompanyData.employee_count].filter(Boolean).join(' · ')}
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-yellow-700 bg-yellow-900/40 px-3 py-2 text-xs font-medium text-yellow-300">
          📄 Clip This Page
        </div>
      )}

      {/* ── Primary action button ──────────────────────────────────────── */}
      {linkedInPageType === 'profile' && linkedInPersonData ? (
        <>
          <button
            onClick={() => void handleCaptureLinkedIn()}
            disabled={captureLoading || contextLoading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {captureLoading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Capturing…</>
            ) : captureSuccess ? (
              <><CheckCircle2 className="h-4 w-4" /> Captured!</>
            ) : (
              <><UserPlus className="h-4 w-4" /> Capture {linkedInPersonData.name}</>
            )}
          </button>
          {captureError && !captureSuccess && (
            <p className="text-xs text-red-400">{captureError}</p>
          )}
        </>
      ) : linkedInPageType === 'search' ? (
        <button
          disabled
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600/60 py-3 text-sm font-semibold text-white cursor-default"
        >
          <Users className="h-4 w-4" /> Open Sidebar to Select People
        </button>
      ) : linkedInPageType === 'company' ? (
        <>
          <button
            onClick={() => void handleResearchCompany()}
            disabled={researchLoading || contextLoading || (!linkedInCompanyData?.company_linkedin_url && !linkedInCompanyData?.website)}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {researchLoading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Researching…</>
            ) : (
              <><Building className="h-4 w-4" /> Research {linkedInCompanyData?.company_name ?? 'This Company'}</>
            )}
          </button>
          {researchError && <p className="text-xs text-red-400">{researchError}</p>}
        </>
      ) : (
        <>
          <button
            onClick={() => void handleClipPage()}
            disabled={clipLoading || contextLoading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {clipLoading ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Clipping…</>
            ) : clipSuccess ? (
              <><CheckCircle2 className="h-4 w-4" /> Clipped!</>
            ) : (
              <><Scissors className="h-4 w-4" /> Clip This Page</>
            )}
          </button>
          {clipError && !clipSuccess && (
            <p className="text-xs text-red-400">{clipError}</p>
          )}
        </>
      )}

      {/* ── Manual entry form ──────────────────────────────────────────── */}
      <div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-gray-200"
        >
          {showForm ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          Add Manually
        </button>

        {showForm && (
          <form onSubmit={(e) => void handleManual(e)} className="mt-3 flex flex-col gap-2">
            {[
              { label: 'Name *',       val: formName,   set: setFormName,  ph: 'Full name',          req: true  },
              { label: 'Company',      val: formCo,     set: setFormCo,    ph: 'Company name',       req: false },
              { label: 'Title',        val: formTitle,  set: setFormTitle, ph: 'Job title',          req: false },
              { label: 'Email',        val: formEmail,  set: setFormEmail, ph: 'work@example.com',   req: false },
              { label: 'LinkedIn URL', val: formLi,     set: setFormLi,    ph: 'linkedin.com/in/…',  req: false },
            ].map(({ label, val, set, ph, req }) => (
              <div key={label}>
                <label className="mb-0.5 block text-[10px] text-gray-400">{label}</label>
                <input
                  type="text"
                  value={val}
                  onChange={(e) => set(e.target.value)}
                  placeholder={ph}
                  required={req}
                  className="w-full rounded border border-gray-700 bg-gray-800 px-2.5 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-green-600"
                />
              </div>
            ))}

            <div>
              <label className="mb-0.5 block text-[10px] text-gray-400">Notes</label>
              <textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Any additional context…"
                rows={2}
                className="w-full resize-none rounded border border-gray-700 bg-gray-800 px-2.5 py-1.5 text-xs text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-green-600"
              />
            </div>

            {formError   && <p className="text-xs text-red-400">{formError}</p>}
            {formSuccess && <p className="text-xs text-green-400">✓ Lead added</p>}

            <button
              type="submit"
              disabled={formLoading || !formName.trim()}
              className="flex items-center justify-center gap-1.5 rounded bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-500 disabled:opacity-60"
            >
              {formLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Lead
            </button>
          </form>
        )}
      </div>

      {/* ── Recent captures ────────────────────────────────────────────── */}
      <div>
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Recent Captures
        </h3>

        {recent.length === 0 ? (
          <p className="text-xs text-gray-500">
            No leads captured yet. Visit a LinkedIn profile or any website to get started.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {recent.map((lead) => (
              <li
                key={lead.id}
                onClick={() => setCurrentLead(lead)}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-gray-800"
              >
                {/* Avatar */}
                <div className="w-7 h-7 rounded-full bg-gray-600 flex items-center justify-center text-[10px] font-medium text-white overflow-hidden shrink-0">
                  {lead.profile_image ? (
                    <img src={lead.profile_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    getInitials(lead.name)
                  )}
                </div>

                {/* Name + company */}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-white">{lead.name}</p>
                  {lead.company && (
                    <p className="truncate text-[10px] text-gray-400">{lead.company}</p>
                  )}
                </div>

                {/* Right: badge + Enrich → + time */}
                <div className="ml-auto flex shrink-0 flex-col items-end gap-0.5">
                  <div className="flex items-center gap-1.5">
                    <Badge variant={SOURCE_BADGE[lead.source as keyof typeof SOURCE_BADGE] ?? 'manual'}>
                      {lead.source}
                    </Badge>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentLead(lead);
                        setActiveTab('enrich');
                      }}
                      className="text-[10px] text-green-400 hover:underline whitespace-nowrap"
                    >
                      Enrich →
                    </button>
                  </div>
                  {lead.created_at && (
                    <span className="text-[10px] text-gray-500">{timeAgo(lead.created_at)}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

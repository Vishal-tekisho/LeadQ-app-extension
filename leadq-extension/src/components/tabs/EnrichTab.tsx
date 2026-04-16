import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Database, Loader2, Mail, Sparkles } from 'lucide-react';
import { MESSAGE_TYPES } from '../../lib/constants';
import { sendMessage } from '../../lib/messaging';
import { useLeadQStore } from '../../store/useLeadQStore';
import { RevealButton } from '../sidebar/RevealButton';
import type { CompanyIntel, EnrichmentResult, StagedLead } from '../../types';

// ── CopyButton ────────────────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <button
      onClick={() => void handleCopy()}
      title="Copy"
      className="ml-1 shrink-0 rounded p-1 text-gray-500 transition-colors hover:bg-gray-700 hover:text-gray-200"
    >
      {copied ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

// ── ResultCard ────────────────────────────────────────────────────────────────

interface ResultCardProps {
  title: string;
  copyText: string;
  children: React.ReactNode;
}

function ResultCard({ title, copyText, children }: ResultCardProps) {
  return (
    <div className="rounded-lg bg-gray-800 p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          {title}
        </span>
        <CopyButton text={copyText} />
      </div>
      {children}
    </div>
  );
}

// ── EnrichResponse ────────────────────────────────────────────────────────────

interface EnrichResponse {
  success: boolean;
  enrichment?: EnrichmentResult;
  research?: CompanyIntel;
  contactId?: string;
  error?: string;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function EnrichTab() {
  // ── Store ──────────────────────────────────────────────────────────────────
  const stagedLeads    = useLeadQStore((s) => s.stagedLeads);
  const currentLead    = useLeadQStore((s) => s.currentLead);
  const setCurrentLead = useLeadQStore((s) => s.setCurrentLead);
  const enrichments    = useLeadQStore((s) => s.enrichments);
  const setEnrichment  = useLeadQStore((s) => s.setEnrichment);
  const setActiveTab   = useLeadQStore((s) => s.setActiveTab);
  const setLoading     = useLeadQStore((s) => s.setLoading);
  const setGlobalError = useLeadQStore((s) => s.setError);

  // Reveal + credits
  const revealedEmails   = useLeadQStore((s) => s.revealedEmails);
  const revealStatus     = useLeadQStore((s) => s.revealStatus);
  const creditsRemaining = useLeadQStore((s) => s.creditsRemaining);
  const setCredits       = useLeadQStore((s) => s.setCredits);
  const setRevealStatus  = useLeadQStore((s) => s.setRevealStatus);
  const setRevealedEmail = useLeadQStore((s) => s.setRevealedEmail);
  const decrementCredits = useLeadQStore((s) => s.decrementCredits);

  // ── Lead selection ─────────────────────────────────────────────────────────
  const [selectedId, setSelectedId] = useState<string>(currentLead?.id ?? '');

  const selectedLead: StagedLead | undefined =
    stagedLeads.find((l) => l.id === selectedId) ??
    (stagedLeads[0] as StagedLead | undefined);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setCurrentLead(stagedLeads.find((l) => l.id === id) ?? null);
  };

  // ── Cached enrichment ──────────────────────────────────────────────────────
  const cachedEnrichment: EnrichmentResult | undefined = selectedLead
    ? enrichments[selectedLead.id]
    : undefined;

  // ── Enrich state ───────────────────────────────────────────────────────────
  const [enrichLoading, setEnrichLoading] = useState(false);
  const [enrichError, setEnrichError]     = useState<string | null>(null);
  /** 0 = idle  1 = enriching  2 = promoting  3 = researching */
  const [enrichStep, setEnrichStep]       = useState<0 | 1 | 2 | 3>(0);
  const [researchResult, setResearchResult] = useState<CompanyIntel | null>(null);
  const [savedTocrm, setSavedToCrm]       = useState(false);

  // Listen for step-progress messages from the background service worker
  useEffect(() => {
    const handler = (msg: { type: string; step?: 1 | 2 | 3 }) => {
      if (msg.type === MESSAGE_TYPES.ENRICH_PROGRESS && msg.step) {
        setEnrichStep(msg.step);
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, []);

  // Sync credits from storage on mount and listen for background updates
  useEffect(() => {
    chrome.storage.local.get('credits_remaining', (data) => {
      if (typeof data.credits_remaining === 'number') {
        setCredits(data.credits_remaining);
      }
    });
    const handler = (msg: { type: string; credits?: number }) => {
      if (msg.type === 'CREDITS_UPDATED' && typeof msg.credits === 'number') {
        setCredits(msg.credits);
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [setCredits]);

  // ── Reveal email ───────────────────────────────────────────────────────────
  const handleRevealEmail = async (lead: StagedLead) => {
    const key = lead.linkedin_url;
    if (!key) return;
    if (creditsRemaining === 0) return;
    setRevealStatus(key, 'loading');
    try {
      const res = await sendMessage<{ success: boolean; email?: string; error?: string }>(
        'REVEAL_CONTACT',
        { linkedin_url: key, name: lead.name, company: lead.company, title: lead.title },
      );
      if (res.success) {
        setRevealedEmail(key, res.email ?? '');
        setRevealStatus(key, res.email ? 'revealed' : 'unavailable');
        decrementCredits(1);
      } else {
        setRevealStatus(key, 'error');
      }
    } catch {
      setRevealStatus(key, 'error');
    }
  };

  const handleEnrich = async () => {
    if (!selectedLead) return;
    setEnrichLoading(true);
    setLoading(true);
    setEnrichError(null);
    setEnrichStep(0);
    setResearchResult(null);

    try {
      const res = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.ENRICH_LEAD,
        payload: { lead: selectedLead },
      }) as EnrichResponse;

      if (!res?.success) throw new Error(res?.error ?? 'Enrichment failed');

      if (res.enrichment) {
        setEnrichment(selectedLead.id, res.enrichment);
      }
      if (res.research) {
        setResearchResult(res.research);
      }
      if (res.contactId) {
        // Mark the lead as promoted in the store
        useLeadQStore.setState((state) => ({
          stagedLeads: state.stagedLeads.map((l) =>
            l.id === selectedLead.id ? { ...l, promoted: true } : l,
          ),
        }));
        setSavedToCrm(true);
      }
    } catch (err) {
      const msg = (err as Error).message;
      setEnrichError(msg);
    } finally {
      setEnrichLoading(false);
      setLoading(false);
      setEnrichStep(0);
    }
  };

  const isAlreadyPromoted = selectedLead?.promoted || savedTocrm;

  // ── No-leads guard ─────────────────────────────────────────────────────────
  if (stagedLeads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
        <Sparkles className="h-8 w-8 text-gray-600" />
        <p className="text-sm text-gray-400">
          Capture a lead first to use AI enrichment.
        </p>
        <button
          onClick={() => setActiveTab('capture')}
          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-500"
        >
          Go to Capture
        </button>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4 p-4">

      {/* ── Lead selector ───────────────────────────────────────────── */}
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          Select Lead
        </label>
        <select
          value={selectedLead?.id ?? ''}
          onChange={(e) => handleSelect(e.target.value)}
          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-green-600"
        >
          {stagedLeads.map((lead) => (
            <option key={lead.id} value={lead.id}>
              {lead.name}{lead.company ? ` \u2014 ${lead.company}` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* ── Contact Information quick-reveal ─────────────────────── */}
      {selectedLead && (
        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
          <p className="text-xs font-medium text-gray-300 mb-2">Contact Information</p>

          {/* Email row */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Mail className="w-3 h-3 text-gray-500" />
              <span className="text-xs text-gray-400">Email</span>
            </div>
            {selectedLead.email ? (
              <div className="flex items-center gap-1">
                <span className="text-xs text-green-400 font-mono">{selectedLead.email}</span>
                <CopyButton text={selectedLead.email} />
              </div>
            ) : (
              <RevealButton
                status={selectedLead.linkedin_url ? (revealStatus[selectedLead.linkedin_url] ?? 'idle') : 'idle'}
                value={selectedLead.linkedin_url ? revealedEmails[selectedLead.linkedin_url] : undefined}
                label="Access email"
                onClick={() => void handleRevealEmail(selectedLead)}
              />
            )}
          </div>

          {/* Credits indicator */}
          {creditsRemaining !== null && (
            <p className="text-[10px] text-gray-600 text-right">{creditsRemaining} credits remaining</p>
          )}
        </div>
      )}

      {/* ── Enrich button ────────────────────────────────────────────── */}
      <button
        onClick={() => void handleEnrich()}
        disabled={enrichLoading || !selectedLead}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {enrichLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {enrichStep === 1 && 'Analyzing lead…'}
            {enrichStep === 2 && 'Saving to CRM…'}
            {enrichStep === 3 && 'Researching company…'}
            {enrichStep === 0 && 'Working…'}
          </>
        ) : (
          <><Sparkles className="h-4 w-4" /> {cachedEnrichment ? 'Re-enrich' : 'Enrich with AI'}</>
        )}
      </button>

      {/* ── Step progress indicators ─────────────────────────────────── */}
      {enrichLoading && (
        <div className="flex items-center justify-between rounded-lg bg-gray-800 px-3 py-2">
          {(['Analyze', 'Save to CRM', 'Research'] as const).map((label, i) => {
            const step = (i + 1) as 1 | 2 | 3;
            const isDone    = enrichStep > step;
            const isActive  = enrichStep === step;
            return (
              <div key={step} className="flex flex-1 flex-col items-center gap-1">
                <div className={[
                  'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold',
                  isDone   ? 'bg-green-600 text-white'
                  : isActive ? 'bg-green-500/30 text-green-400 ring-1 ring-green-500'
                  : 'bg-gray-700 text-gray-500',
                ].join(' ')}>
                  {isDone ? <CheckCircle2 className="h-3 w-3" /> : step}
                </div>
                <span className={`text-[9px] ${isActive ? 'text-green-400' : isDone ? 'text-green-600' : 'text-gray-600'}`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {enrichError && <p className="text-xs text-red-400">{enrichError}</p>}

      {/* ── Result cards ─────────────────────────────────────────────── */}
      {cachedEnrichment && (
        <>
          {/* CRM saved badge / Save button */}
          {isAlreadyPromoted ? (
            <div className="flex items-center justify-center gap-1.5 py-2 text-xs text-green-400">
              <CheckCircle2 className="h-3 w-3" />
              Saved to CRM
            </div>
          ) : (
            <button
              onClick={() => void handleEnrich()}
              disabled={enrichLoading || !selectedLead}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-600 bg-gray-800 py-2 text-xs font-medium text-gray-300 transition-colors hover:bg-gray-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enrichLoading && enrichStep === 2 ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…</>
              ) : (
                <><Database className="h-3 w-3" /> Save to CRM</>
              )}
            </button>
          )}

          <div className="flex flex-col gap-3">

            <ResultCard
              title="Personalized Intro"
              copyText={cachedEnrichment.personalized_intro}
            >
              <p className="text-xs leading-relaxed text-gray-300">
                {cachedEnrichment.personalized_intro}
              </p>
            </ResultCard>

            <ResultCard
              title="Icebreaker"
              copyText={cachedEnrichment.icebreaker}
            >
              <p className="text-xs leading-relaxed text-gray-300">
                {cachedEnrichment.icebreaker}
              </p>
            </ResultCard>

            <ResultCard
              title="Lead Summary"
              copyText={cachedEnrichment.lead_summary.map((b) => `- ${b}`).join('\n')}
            >
              <ul className="flex flex-col gap-1">
                {cachedEnrichment.lead_summary.map((point, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-gray-300">
                    <span className="mt-0.5 shrink-0 text-green-500">&ndash;</span>
                    {point}
                  </li>
                ))}
              </ul>
            </ResultCard>

            <ResultCard
              title="Suggested Subject Line"
              copyText={cachedEnrichment.suggested_subject_line}
            >
              <code className="block rounded bg-gray-900 px-2 py-1 font-mono text-xs text-green-300">
                {cachedEnrichment.suggested_subject_line}
              </code>
            </ResultCard>
          </div>

          {/* ── Company Research results ──────────────────────────── */}
          {researchResult && (
            <div className="flex flex-col gap-2 rounded-lg border border-gray-700 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Company Intel
                </span>
                {researchResult.company_name && (
                  <span className="text-xs font-medium text-green-400">
                    {researchResult.company_name}
                  </span>
                )}
              </div>

              {researchResult.industry && (
                <p className="text-xs text-gray-400">
                  <span className="text-gray-500">Industry: </span>
                  {researchResult.industry}
                </p>
              )}

              {researchResult.employee_size_estimate && (
                <p className="text-xs text-gray-400">
                  <span className="text-gray-500">Size: </span>
                  {researchResult.employee_size_estimate}
                </p>
              )}

              {researchResult.value_proposition && (
                <p className="text-xs leading-relaxed text-gray-300">
                  {researchResult.value_proposition}
                </p>
              )}

              {researchResult.key_products.length > 0 && (
                <div>
                  <p className="mb-1 text-[10px] text-gray-500">Key Products</p>
                  <div className="flex flex-wrap gap-1">
                    {researchResult.key_products.map((p, i) => (
                      <span key={i} className="rounded bg-gray-700 px-1.5 py-0.5 text-[10px] text-gray-300">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {researchResult.tech_stack_hints.length > 0 && (
                <div>
                  <p className="mb-1 text-[10px] text-gray-500">Tech Stack</p>
                  <div className="flex flex-wrap gap-1">
                    {researchResult.tech_stack_hints.map((t, i) => (
                      <span key={i} className="rounded bg-blue-900/30 px-1.5 py-0.5 text-[10px] text-blue-300">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

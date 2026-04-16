import React, { useEffect, useState } from 'react';
import { AlertTriangle, Building2, CheckCircle2, Copy, Loader2, Search } from 'lucide-react';
import { MESSAGE_TYPES } from '../../lib/constants';
import { useLeadQStore } from '../../store/useLeadQStore';
import type { CompanyIntel } from '../../types';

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

// ── SectionHeader ─────────────────────────────────────────────────────────────

function SectionHeader({ title, copyText }: { title: string; copyText: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
        {title}
      </span>
      <CopyButton text={copyText} />
    </div>
  );
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function Skeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="h-14 animate-pulse rounded-lg bg-gray-800" />
      <div className="h-20 animate-pulse rounded-lg bg-gray-800" />
      <div className="h-16 animate-pulse rounded-lg bg-gray-800" />
    </div>
  );
}

// ── ResearchResponse ──────────────────────────────────────────────────────────

interface ResearchResponse {
  success: boolean;
  result?: CompanyIntel;
  error?: string;
}

// ── URL validation ────────────────────────────────────────────────────────────

function isValidUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// ── isPartialResult ───────────────────────────────────────────────────────────

function isPartialResult(r: CompanyIntel): boolean {
  return (
    !r.value_proposition &&
    r.key_products.length === 0 &&
    r.tech_stack_hints.length === 0
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ResearchTab() {
  // ── Store ──────────────────────────────────────────────────────────────────
  const setLoading     = useLeadQStore((s) => s.setLoading);
  const setGlobalError = useLeadQStore((s) => s.setError);

  // ── State ──────────────────────────────────────────────────────────────────
  const [url, setUrl]                     = useState('');
  const [urlError, setUrlError]           = useState<string | null>(null);
  const [researching, setResearching]     = useState(false);
  const [result, setResult]               = useState<CompanyIntel | null>(null);
  const [researchError, setResearchError] = useState<string | null>(null);

  // ── Pre-fill with current tab URL ─────────────────────────────────────────
  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.url && isValidUrl(tab.url) && !tab.url.includes('linkedin.com')) {
        setUrl(tab.url);
      }
    });
  }, []);

  // ── Research handler ───────────────────────────────────────────────────────
  const handleResearch = async () => {
    setUrlError(null);
    setResearchError(null);

    if (!isValidUrl(url.trim())) {
      setUrlError('Please enter a valid URL (https://...)');
      return;
    }
    if (url.trim().includes('linkedin.com')) {
      setUrlError("LinkedIn profile URLs can't be researched — enter the company's website URL instead");
      return;
    }

    setResearching(true);
    setLoading(true);
    setResult(null);

    try {
      const res = await chrome.runtime.sendMessage({
        type: MESSAGE_TYPES.RESEARCH_COMPANY,
        payload: { url: url.trim() },
      }) as ResearchResponse;

      if (!res?.success) throw new Error(res?.error ?? 'Research failed');
      if (res.result) setResult(res.result);
    } catch (err) {
      const msg = (err as Error).message;
      setResearchError(msg);
      setGlobalError(msg);
    } finally {
      setResearching(false);
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') void handleResearch();
  };

  const handleTryAgain = () => {
    setResearchError(null);
    setResult(null);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4 p-4">

      {/* ── URL input ───────────────────────────────────────────────── */}
      <div>
        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          Company URL
        </label>
        <input
          type="url"
          value={url}
          onChange={(e) => { setUrl(e.target.value); setUrlError(null); }}
          onKeyDown={handleKeyDown}
          placeholder="https://company.com"
          className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-green-600"
        />
        {urlError && <p className="mt-1 text-xs text-red-400">{urlError}</p>}
      </div>

      {/* ── Research button ──────────────────────────────────────────── */}
      <button
        onClick={() => void handleResearch()}
        disabled={researching || !url.trim()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {researching ? (
          <><Loader2 className="h-4 w-4 animate-spin" /> Researching&hellip;</>
        ) : (
          <><Search className="h-4 w-4" /> Research Company</>
        )}
      </button>

      {/* ── Loading skeleton ─────────────────────────────────────────── */}
      {researching && <Skeleton />}

      {/* ── Error state ──────────────────────────────────────────────── */}
      {researchError && !researching && (
        <div className="flex flex-col gap-2 rounded-lg border border-red-800 bg-red-900/40 p-3">
          <p className="text-xs text-red-300">{researchError}</p>
          <button
            onClick={handleTryAgain}
            className="self-start rounded bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-600"
          >
            Try Again
          </button>
        </div>
      )}

      {/* ── Empty / initial state ─────────────────────────────────────── */}
      {!researching && !researchError && !result && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <Building2 className="h-8 w-8 text-gray-600" />
          <p className="text-xs text-gray-500">
            Enter a company URL above to research them instantly.
          </p>
        </div>
      )}

      {/* ── Results ──────────────────────────────────────────────────── */}
      {result && !researching && (
        <div className="flex flex-col gap-4">

          {/* Partial data warning */}
          {isPartialResult(result) && (
            <div className="flex items-start gap-2 rounded-lg border border-yellow-700 bg-yellow-900/40 px-3 py-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400" />
              <p className="text-xs text-yellow-300">
                Limited data &mdash; page may be JavaScript-only
              </p>
            </div>
          )}

          {/* Company header */}
          <div className="rounded-lg bg-gray-800 px-4 py-3">
            {result.company_name ? (
              <h2 className="text-base font-bold text-white">{result.company_name}</h2>
            ) : (
              <h2 className="text-base font-bold italic text-gray-500">Unknown company</h2>
            )}
            <div className="mt-1.5 flex flex-wrap gap-2">
              {result.industry && (
                <span className="inline-flex items-center rounded-full bg-blue-900/60 px-2.5 py-0.5 text-xs font-medium text-blue-300">
                  {result.industry}
                </span>
              )}
              {result.employee_size_estimate && (
                <span className="inline-flex items-center rounded-full bg-gray-700 px-2.5 py-0.5 text-xs text-gray-300">
                  {result.employee_size_estimate}
                </span>
              )}
            </div>
          </div>

          {/* Value Proposition */}
          {result.value_proposition && (
            <div className="rounded-lg bg-gray-800 p-3">
              <SectionHeader title="Value Proposition" copyText={result.value_proposition} />
              <p className="mt-1.5 text-xs leading-relaxed text-gray-300">
                {result.value_proposition}
              </p>
            </div>
          )}

          {/* Key Products / Services */}
          {result.key_products.length > 0 && (
            <div className="rounded-lg bg-gray-800 p-3">
              <SectionHeader
                title="Key Products / Services"
                copyText={result.key_products.map((p) => `- ${p}`).join('\n')}
              />
              <ul className="mt-1.5 flex flex-col gap-1">
                {result.key_products.map((product, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-gray-300">
                    <span className="mt-0.5 shrink-0 text-green-500">&ndash;</span>
                    {product}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tech Stack Hints */}
          {result.tech_stack_hints.length > 0 && (
            <div className="rounded-lg bg-gray-800 p-3">
              <SectionHeader
                title="Tech Stack Hints"
                copyText={result.tech_stack_hints.join(', ')}
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {result.tech_stack_hints.map((tech, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center rounded bg-gray-700 px-2 py-0.5 text-[11px] text-gray-300"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect, useCallback } from "react";
import { Zap } from "lucide-react";
import { useLeadQStore } from "@/src/store/useLeadQStore";
import { handleExportLeads } from "@/src/utils/export";
import type { StagedLead } from "@/src/types";

// -- Types & defaults ----------------------------------------------------------

interface OptionsSettings {
  backendUrl: string;
  autoEnrich: boolean;
  showSidebar: boolean;
  theme: "dark" | "light";
}

const DEFAULT_SETTINGS: OptionsSettings = {
  backendUrl: "http://localhost:8000",
  autoEnrich: false,
  showSidebar: true,
  theme: "dark",
};

const STORAGE_KEY = "leadq-options";

// -- File-private helpers ------------------------------------------------------

interface SectionProps {
  title: string;
  children: React.ReactNode;
}
function Section({ title, children }: SectionProps) {
  return (
    <section className="mb-6">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-400">
        {title}
      </h2>
      <div className="rounded-lg border border-gray-700 bg-gray-800 divide-y divide-gray-700">
        {children}
      </div>
    </section>
  );
}

interface RowProps {
  label: string;
  description?: string;
  children: React.ReactNode;
}
function Row({ label, description, children }: RowProps) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium text-gray-100">{label}</div>
        {description && (
          <div className="mt-0.5 text-xs text-gray-400">{description}</div>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
}
function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={[
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200",
        checked ? "bg-green-600" : "bg-gray-600",
      ].join(" ")}
    >
      <span
        className={[
          "pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow ring-0 transition-transform duration-200",
          checked ? "translate-x-5" : "translate-x-0",
        ].join(" ")}
      />
    </button>
  );
}

interface ConfirmModalProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}
function ConfirmModal({ message, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="mx-4 w-full max-w-sm rounded-lg border border-gray-600 bg-gray-800 p-5 shadow-xl">
        <h3 className="mb-1 text-sm font-semibold text-white">Are you sure?</h3>
        <p className="mb-5 text-sm text-gray-400">{message}</p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-md border border-gray-600 bg-transparent px-4 py-1.5 text-sm text-gray-300 hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="rounded-md bg-red-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-red-500 transition-colors"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

// -- Main App ------------------------------------------------------------------

export default function App() {
  // -- Store -------------------------------------------------------------------
  const user = useLeadQStore((s) => s.user);
  const isAuthenticated = useLeadQStore((s) => s.isAuthenticated);
  const clearAuth = useLeadQStore((s) => s.clearAuth);
  const stagedLeads: StagedLead[] = useLeadQStore((s) => s.stagedLeads);
  const clearStagedLeads = useLeadQStore((s) => s.clearStagedLeads);
  const creditsRemaining = useLeadQStore((s) => s.creditsRemaining);
  const setCredits = useLeadQStore((s) => s.setCredits);

  // -- Settings state ----------------------------------------------------------
  const [settings, setSettings] = useState<OptionsSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  // -- UI state ----------------------------------------------------------------
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "ok" | "fail">("idle");
  const [testMessage, setTestMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  // Load credits from storage on mount and listen for updates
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

  // Load on mount
  useEffect(() => {
    chrome.storage.sync.get(STORAGE_KEY, (result) => {
      const stored = result[STORAGE_KEY] as Partial<OptionsSettings> | undefined;
      if (stored) {
        setSettings((prev) => ({ ...prev, ...stored }));
      }
      setLoaded(true);
    });
  }, []);

  // -- Handlers ----------------------------------------------------------------

  const update = useCallback(<K extends keyof OptionsSettings>(key: K, value: OptionsSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleTestConnection = useCallback(async () => {
    setTestStatus("testing");
    setTestMessage("");
    try {
      const url = settings.backendUrl.replace(/\/$/, "");
      const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        setTestStatus("ok");
        setTestMessage("Connected \u2713");
      } else {
        setTestStatus("fail");
        setTestMessage(`Connection failed \u2717 (HTTP ${res.status})`);
      }
    } catch (err) {
      setTestStatus("fail");
      setTestMessage(`Connection failed \u2717 (${(err as Error).message})`);
    }
  }, [settings.backendUrl]);

  const handleSave = useCallback(() => {
    setSaving(true);
    chrome.storage.sync.set({ [STORAGE_KEY]: settings }, () => {
      setSaving(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    });
  }, [settings]);

  const handleExport = useCallback(() => {
    handleExportLeads(stagedLeads);
  }, [stagedLeads]);

  const handleClearConfirmed = useCallback(() => {
    clearStagedLeads();
    chrome.storage.local.remove("leadq-store");
    setConfirmClear(false);
  }, [clearStagedLeads]);

  const handleLogin = useCallback(() => {
    if (typeof chrome?.action?.openPopup === "function") {
      chrome.action.openPopup();
    }
  }, []);

  const version = import.meta.env.VITE_APP_VERSION ?? "1.0.0";

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-sm text-gray-400">Loading settings\u2026</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-gray-700 bg-gray-900 px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-green-600 text-xs font-bold text-white">
              L
            </div>
            <span className="text-base font-bold tracking-wide text-green-400">LeadQ</span>
            <span className="ml-1 text-sm text-gray-400">Settings</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-8 pb-28">

        {/* a. API Configuration */}
        <Section title="API Configuration">
          <div className="px-4 py-3">
            <label className="mb-1 block text-sm font-medium text-gray-100">
              Backend URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={settings.backendUrl}
                onChange={(e) => {
                  update("backendUrl", e.target.value);
                  setTestStatus("idle");
                }}
                className="flex-1 rounded-md border border-gray-600 bg-gray-700 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500"
                placeholder="http://localhost:8000"
              />
              <button
                onClick={handleTestConnection}
                disabled={testStatus === "testing"}
                className="rounded-md bg-gray-700 border border-gray-600 px-4 py-2 text-sm font-medium text-gray-100 hover:bg-gray-600 transition-colors disabled:opacity-50"
              >
                {testStatus === "testing" ? "Testing\u2026" : "Test Connection"}
              </button>
            </div>
            {testStatus === "ok" && (
              <p className="mt-2 text-xs font-medium text-green-400">{testMessage}</p>
            )}
            {testStatus === "fail" && (
              <p className="mt-2 text-xs font-medium text-red-400">{testMessage}</p>
            )}
          </div>
        </Section>

        {/* b-1. Credits */}
        <section className="mb-6">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-2">
            <Zap className="w-4 h-4 text-yellow-400" />
            Credits
          </h2>
          <div className="rounded-lg border border-gray-700 bg-gray-800 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400">Remaining credits</span>
              <span className="text-sm font-bold text-white">{creditsRemaining ?? '—'}</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-1.5 mb-3">
              <div
                className={[
                  'h-1.5 rounded-full transition-all',
                  (creditsRemaining ?? 0) > 10
                    ? 'bg-green-500'
                    : (creditsRemaining ?? 0) > 0
                    ? 'bg-yellow-500'
                    : 'bg-red-500',
                ].join(' ')}
                style={{ width: `${Math.min(((creditsRemaining ?? 0) / 100) * 100, 100)}%` }}
              />
            </div>
            <button
              onClick={() => chrome.tabs.create({ url: 'https://app.leadq.io/billing' })}
              className="text-xs text-green-400 hover:text-green-300 transition-colors"
            >
              Buy more credits →
            </button>
          </div>
        </section>

        {/* c. Account */}
        <Section title="Account">
          {isAuthenticated && user ? (
            <>
              <Row label="Signed in as">
                <span className="text-sm text-gray-300">
                  {[user.first_name, user.last_name].filter(Boolean).join(" ") || user.email}
                </span>
              </Row>
              <Row label="Email">
                <span className="text-sm text-gray-400">{user.email}</span>
              </Row>
              <div className="px-4 py-3">
                <button
                  onClick={clearAuth}
                  className="rounded-md border border-red-700 bg-transparent px-4 py-1.5 text-sm font-medium text-red-400 hover:bg-red-900/30 transition-colors"
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <Row label="Not signed in" description="Log in to sync leads and access enrichment.">
              <button
                onClick={handleLogin}
                className="rounded-md bg-green-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-500 transition-colors"
              >
                Login
              </button>
            </Row>
          )}
        </Section>

        {/* c. Preferences */}
        <Section title="Preferences">
          <Row
            label="Auto-enrich on capture"
            description="Automatically enrich a lead immediately after it is captured."
          >
            <Toggle
              checked={settings.autoEnrich}
              onChange={(v) => update("autoEnrich", v)}
              label="Auto-enrich on capture"
            />
          </Row>
          <Row
            label="Show sidebar on LinkedIn"
            description="Display the LeadQ sidebar panel on LinkedIn profile pages."
          >
            <Toggle
              checked={settings.showSidebar}
              onChange={(v) => update("showSidebar", v)}
              label="Show sidebar on LinkedIn"
            />
          </Row>
          <Row label="Theme">
            <div className="flex rounded-md border border-gray-600 overflow-hidden">
              {(["dark", "light"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => update("theme", t)}
                  className={[
                    "px-4 py-1.5 text-sm font-medium capitalize transition-colors",
                    settings.theme === t
                      ? "bg-green-600 text-white"
                      : "bg-transparent text-gray-400 hover:text-gray-200",
                  ].join(" ")}
                >
                  {t}
                </button>
              ))}
            </div>
          </Row>
        </Section>

        {/* d. Data Management */}
        <Section title="Data Management">
          <Row label="Staged leads">
            <span className="rounded-full bg-gray-700 px-3 py-0.5 text-xs font-semibold text-gray-200">
              {stagedLeads.length}
            </span>
          </Row>
          <div className="px-4 py-3 flex flex-wrap gap-3">
            <button
              onClick={handleExport}
              disabled={stagedLeads.length === 0}
              className="rounded-md border border-gray-600 bg-transparent px-4 py-1.5 text-sm font-medium text-gray-200 hover:bg-gray-700 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              Export All Leads as JSON
            </button>
            <button
              onClick={() => setConfirmClear(true)}
              disabled={stagedLeads.length === 0}
              className="rounded-md border border-red-700 bg-transparent px-4 py-1.5 text-sm font-medium text-red-400 hover:bg-red-900/30 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              Clear All Staged Leads
            </button>
          </div>
        </Section>

        {/* e. About */}
        <Section title="About">
          <Row label="Version">
            <span className="text-sm text-gray-400">v{version}</span>
          </Row>
          <div className="px-4 py-3">
            <a
              href="https://leadq.io/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-400 hover:text-blue-300 underline transition-colors"
            >
              View Docs \u2197
            </a>
          </div>
        </Section>
      </main>

      {/* Sticky footer Save button */}
      <footer className="fixed bottom-0 left-0 right-0 border-t border-gray-700 bg-gray-900 px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-end gap-4">
          {savedToast && (
            <span className="text-sm font-medium text-green-400">
              Settings saved \u2713
            </span>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-md bg-green-600 px-6 py-2 text-sm font-semibold text-white hover:bg-green-500 transition-colors disabled:opacity-50"
          >
            {saving ? "Saving\u2026" : "Save Settings"}
          </button>
        </div>
      </footer>

      {/* Confirm modal */}
      {confirmClear && (
        <ConfirmModal
          message="This will permanently delete all staged leads. This cannot be undone."
          onConfirm={handleClearConfirmed}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </div>
  );
}

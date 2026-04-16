import type { StagedLead } from "../types";

/**
 * Serialise staged leads to a formatted JSON string.
 */
export function exportLeadsAsJSON(leads: StagedLead[]): string {
  return JSON.stringify(leads, null, 2);
}

/**
 * Trigger a browser file download for the given content.
 *
 * @param content  - String content (e.g. JSON).
 * @param filename - Suggested filename for the download dialog.
 */
export function triggerDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export all staged leads and trigger an immediate download.
 * Filename format: `leadq-leads-YYYY-MM-DD.json`.
 */
export function handleExportLeads(leads: StagedLead[]): void {
  const json = exportLeadsAsJSON(leads);
  const date = new Date().toISOString().slice(0, 10);
  triggerDownload(json, `leadq-leads-${date}.json`);
}

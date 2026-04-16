import { describe, it, expect, vi, beforeEach } from "vitest";
import { exportLeadsAsJSON, triggerDownload, handleExportLeads } from "@/src/utils/export";
import type { StagedLead } from "@/src/types";

// -- Fixtures -------------------------------------------------------------------

const LEAD1: StagedLead = {
  id: "lead-1",
  user_id: "u1",
  name: "Alice Smith",
  company: "Acme",
  source: "linkedin",
  promoted: false,
  created_at: "2026-04-11T10:00:00.000Z",
};

const LEAD2: StagedLead = {
  id: "lead-2",
  user_id: "u1",
  name: "Bob Jones",
  company: "Beta",
  source: "website",
  promoted: false,
  created_at: "2026-04-11T11:00:00.000Z",
};

// -- Mocks ----------------------------------------------------------------------

// Capture real createElement once at module init, before any spy wraps it
const realCreateElement = document.createElement.bind(document);

let anchorClick: ReturnType<typeof vi.fn>;

beforeEach(() => {
  anchorClick = vi.fn();

  // Mock URL object methods
  globalThis.URL.createObjectURL = vi.fn().mockReturnValue("blob:fake-url");
  globalThis.URL.revokeObjectURL = vi.fn();

  // Mock createElement so we can intercept anchor creation
  vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
    if (tag === "a") {
      const a = realCreateElement("a") as HTMLAnchorElement;
      a.click = anchorClick as unknown as () => void;
      return a;
    }
    return realCreateElement(tag);
  });

  vi.spyOn(document.body, "appendChild").mockImplementation((node) => node);
  vi.spyOn(document.body, "removeChild").mockImplementation((node) => node);
});

// -- Tests ----------------------------------------------------------------------

describe("exportLeadsAsJSON", () => {
  it("returns a valid JSON string for two leads", () => {
    const json = exportLeadsAsJSON([LEAD1, LEAD2]);
    const parsed = JSON.parse(json) as StagedLead[];
    expect(parsed).toHaveLength(2);
    expect(parsed[0].id).toBe("lead-1");
    expect(parsed[1].name).toBe("Bob Jones");
  });

  it("returns a formatted (indented) JSON string", () => {
    const json = exportLeadsAsJSON([LEAD1]);
    expect(json).toContain("\n");
    expect(json).toContain("  ");
  });

  it("returns '[]' for an empty array", () => {
    const json = exportLeadsAsJSON([]);
    expect(JSON.parse(json)).toEqual([]);
  });
});

describe("triggerDownload", () => {
  it("creates an anchor element and calls click", () => {
    triggerDownload('{"test":1}', "output.json");
    expect(anchorClick).toHaveBeenCalledTimes(1);
  });

  it("uses the provided filename as the download attribute", () => {
    const createSpy = vi.spyOn(document, "createElement");
    triggerDownload("[]", "myfile.json");
    const a = createSpy.mock.results.find((r) => (r.value as HTMLElement).tagName === "A")
      ?.value as HTMLAnchorElement | undefined;
    expect(a?.download).toBe("myfile.json");
  });

  it("calls URL.createObjectURL and URL.revokeObjectURL", () => {
    triggerDownload("[]", "test.json");
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:fake-url");
  });
});

describe("handleExportLeads", () => {
  it("calls triggerDownload with correct ISO-date filename format", () => {
    // Freeze date
    const mockDate = new Date("2026-04-11T00:00:00.000Z");
    vi.setSystemTime(mockDate);

    handleExportLeads([LEAD1, LEAD2]);

    // Anchor click means triggerDownload was called via handleExportLeads
    expect(anchorClick).toHaveBeenCalledTimes(1);

    const createSpy = vi.spyOn(document, "createElement");
    // filename was already set on the anchor from the handleExportLeads call above;
    // verify by calling again and inspecting
    handleExportLeads([LEAD1]);
    const a = createSpy.mock.results.find((r) => (r.value as HTMLElement).tagName === "A")
      ?.value as HTMLAnchorElement | undefined;
    expect(a?.download).toMatch(/^leadq-leads-\d{4}-\d{2}-\d{2}\.json$/);

    vi.useRealTimers();
  });
});

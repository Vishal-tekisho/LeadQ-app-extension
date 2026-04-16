import { vi, beforeEach } from "vitest";

// -- Chrome API mock ------------------------------------------------------------
// Installed as a vitest setupFile so every test file gets a fully stubbed
// global `chrome` object with no real browser access.

const mockChrome = {
  runtime: {
    sendMessage: vi.fn().mockResolvedValue({ success: true }),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    lastError: undefined as chrome.runtime.LastError | undefined,
    getURL: vi.fn((path: string) => `chrome-extension://fake-id/${path}`),
  },
  storage: {
    local: {
      get: vi.fn().mockResolvedValue({}),
      set: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined),
    },
    sync: {
      get: vi.fn().mockResolvedValue({}),
      set: vi.fn().mockResolvedValue(undefined),
    },
  },
  tabs: {
    query: vi.fn().mockImplementation((_query, callback) => {
      const result = [{ url: "https://linkedin.com/in/test", title: "Test User" }];
      if (typeof callback === "function") callback(result);
      return Promise.resolve(result);
    }),
  },
  notifications: {
    create: vi.fn(),
  },
  action: {
    setBadgeText: vi.fn(),
    setBadgeBackgroundColor: vi.fn(),
    openPopup: vi.fn(),
  },
};

// Assign to globalThis so all imports of `chrome.*` resolve
Object.defineProperty(globalThis, "chrome", {
  value: mockChrome,
  writable: true,
});

// Reset all mocks between tests
beforeEach(() => {
  vi.clearAllMocks();
  // Re-apply defaults that get wiped by clearAllMocks
  mockChrome.runtime.sendMessage.mockResolvedValue({ success: true });
  mockChrome.storage.local.get.mockResolvedValue({});
  mockChrome.storage.local.set.mockResolvedValue(undefined);
  mockChrome.storage.sync.get.mockResolvedValue({});
  mockChrome.storage.sync.set.mockResolvedValue(undefined);
  mockChrome.tabs.query.mockImplementation((_query, callback) => {
    const result = [{ url: "https://linkedin.com/in/test", title: "Test User" }];
    if (typeof callback === "function") callback(result);
    return Promise.resolve(result);
  });
});

export { mockChrome };

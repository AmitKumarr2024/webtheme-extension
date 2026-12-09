import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getSiteHostPermissionPatterns,
  requestSiteStyleAccess,
} from "./site-permissions";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("optional site style access", () => {
  it("requests only the exact site's HTTP and HTTPS origins", async () => {
    const request = vi.fn(async () => true);
    vi.stubGlobal("chrome", { permissions: { request } });

    await expect(requestSiteStyleAccess("Example.COM")).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith({
      origins: ["http://example.com/*", "https://example.com/*"],
    });
  });

  it("rejects malformed hostnames before requesting access", () => {
    expect(() => getSiteHostPermissionPatterns("https://example.com/")).toThrow(
      "invalid hostname",
    );
  });
});

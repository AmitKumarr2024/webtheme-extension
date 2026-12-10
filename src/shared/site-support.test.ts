import { describe, expect, it } from "vitest";
import { getSupportedHostname } from "./site-support";

describe("supported site detection", () => {
  it("accepts Claude.ai as an ordinary HTTPS site", () => {
    expect(getSupportedHostname("https://claude.ai/")).toBe("claude.ai");
  });
});

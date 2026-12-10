// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_ROLE_ATTRIBUTE } from "./types";
import { PageAnalyzer } from "./page-analyzer";

function fixture(): void {
  document.body.innerHTML = `
    <main id="main">
      <header class="site-header">Header</header>
      <section class="card" style="background: #fff; border: 1px solid #ddd; border-radius: 8px">
        <h1>Page heading</h1>
        <p>Body copy</p>
        <p class="muted">Secondary copy</p>
        <a id="link" href="#">Read more</a>
        <button id="neutral" style="background: #e5e5e5; border: 1px solid #ccc">Neutral</button>
        <button id="accent" style="background: #1769d2; color: white">Action</button>
        <input id="input" type="text" />
        <svg id="simple-icon" viewBox="0 0 10 10"><path d="M0 0h10v10H0z" /></svg>
        <svg id="brand-logo" viewBox="0 0 10 10"><path d="M0 0h10v10H0z" /></svg>
        <img id="image" alt="Product image" />
        <video id="video"></video>
        <x-analysis-host id="shadow-host"></x-analysis-host>
      </section>
    </main>
  `;
  document
    .querySelector("#main")
    ?.setAttribute("style", "background-color: rgb(248, 248, 248)");
  const shadowHost = document.querySelector("x-analysis-host");
  if (shadowHost) {
    shadowHost.attachShadow({ mode: "open" }).innerHTML =
      '<button id="shadow-button">Shadow action</button>';
  }
}

describe("PageAnalyzer", () => {
  beforeEach(() => {
    fixture();
  });

  it("classifies page structure and conservatively protects brand and media", () => {
    const analyzer = new PageAnalyzer(document, window);
    analyzer.runQuick();
    const report = analyzer.getSnapshot();

    expect(report.status).toBe("ready");
    expect(report.categoryCounts["main-background"]).toBeGreaterThan(0);
    expect(report.categoryCounts.surface).toBeGreaterThan(0);
    expect(report.categoryCounts.heading).toBeGreaterThan(0);
    expect(report.categoryCounts.link).toBeGreaterThan(0);
    expect(report.categoryCounts.button).toBeGreaterThan(0);
    expect(report.categoryCounts.input).toBeGreaterThan(0);
    expect(report.categoryCounts.icon).toBeGreaterThan(0);
    expect(report.categoryCounts.logo).toBeGreaterThan(0);
    expect(report.categoryCounts.image).toBeGreaterThan(0);
    expect(report.categoryCounts.video).toBeGreaterThan(0);
    expect(report.metrics.openShadowRoots).toBe(1);
    expect(report.metrics.typographySamples).toBeGreaterThan(0);
    expect(report.diagnostics.length).toBeGreaterThan(0);
    expect(JSON.stringify(report.diagnostics)).not.toContain("Page heading");

    analyzer.setRolesActive(true);
    expect(
      document.querySelector("#main")?.getAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toContain("main-background");
    expect(
      document.querySelector("#link")?.getAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toContain("link");
    expect(
      document.querySelector("#neutral")?.getAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toContain("button");
    expect(
      document.querySelector("#accent")?.getAttribute(PAGE_ROLE_ATTRIBUTE),
    ).not.toContain("surface");
    expect(report.categoryCounts.accent).toBeGreaterThan(0);
    expect(
      document.querySelector("#brand-logo")?.hasAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toBe(false);
    expect(
      document.querySelector("#image")?.hasAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toBe(false);
    expect(
      document.querySelector("#video")?.hasAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toBe(false);

    analyzer.dispose();
    expect(
      document.querySelector("#main")?.hasAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toBe(false);
  });

  it("composites translucent surfaces and preserves gradients and low-confidence paint", () => {
    const parent = document.createElement("section");
    parent.style.backgroundColor = "rgb(32, 36, 44)";
    parent.innerHTML = `
      <article id="translucent-card" class="card" style="background-color: rgba(255, 255, 255, .5); border-radius: 8px">
        <p id="low-contrast" style="color: #777">Low contrast copy</p>
      </article>
      <div id="gradient-card" class="card" style="background-image: linear-gradient(white, #ddd)">Gradient surface</div>
    `;
    document.body.append(parent);

    const analyzer = new PageAnalyzer(document, window);
    analyzer.runQuick();
    const report = analyzer.getSnapshot();
    const translucent = report.diagnostics.find((item) =>
      item.detectedCategories.includes("surface"),
    );

    expect(translucent?.effectiveBackground).toMatch(/^rgb\(/);
    expect(report.metrics.contrastFailures).toBeGreaterThan(0);
    expect(
      report.diagnostics.some(
        (item) =>
          item.action === "preserve" && item.reason.includes("gradient"),
      ),
    ).toBe(true);

    analyzer.setRolesActive(true);
    expect(
      document
        .querySelector("#gradient-card")
        ?.hasAttribute(PAGE_ROLE_ATTRIBUTE),
    ).toBe(false);
    analyzer.dispose();
  });

  it("analyzes added elements incrementally in adaptive mode", async () => {
    const analyzer = new PageAnalyzer(document, window);
    analyzer.runQuick();
    analyzer.setRolesActive(true);
    analyzer.setAdaptive(true);

    const button = document.createElement("button");
    button.id = "late-button";
    button.textContent = "Late action";
    document.querySelector("main")?.append(button);

    await vi.waitFor(() => {
      expect(button.getAttribute(PAGE_ROLE_ATTRIBUTE)).toContain("button");
    });
    expect(analyzer.getSnapshot().adaptive).toBe(true);

    analyzer.setAdaptive(false);
    expect(analyzer.getSnapshot().adaptive).toBe(false);
    analyzer.dispose();
  });

  it("bounds quick scans and reuses computed styles within a scan", () => {
    const container = document.createElement("div");
    container.innerHTML = Array.from(
      { length: 240 },
      (_, index) => `<p>Quick sample ${index}</p>`,
    ).join("");
    document.body.append(container);

    const getComputedStyle = vi.spyOn(window, "getComputedStyle");
    const analyzer = new PageAnalyzer(document, window);
    analyzer.runQuick();
    const report = analyzer.getSnapshot();

    expect(report.inspected).toBeLessThanOrEqual(180);
    expect(report.durationMs).toBeGreaterThanOrEqual(0);
    expect(getComputedStyle.mock.calls.length).toBeLessThanOrEqual(
      report.inspected + 2,
    );

    analyzer.dispose();
    getComputedStyle.mockRestore();
  });

  it("yields through a bounded deep scan and completes with a confidence report", async () => {
    const container = document.createElement("div");
    container.innerHTML = Array.from(
      { length: 420 },
      (_, index) => `<p class="copy-${index}">Sample ${index}</p>`,
    ).join("");
    document.body.append(container);

    const analyzer = new PageAnalyzer(document, window);
    analyzer.runDeep();
    await vi.waitFor(() => {
      expect(analyzer.getSnapshot().status).toBe("ready");
    });

    const report = analyzer.getSnapshot();
    expect(report.runMode).toBe("deep");
    expect(report.progress).toBe(100);
    expect(report.inspected).toBeGreaterThan(120);
    expect(report.inspected).toBeLessThanOrEqual(5000);
    expect(report.confidence).toBeGreaterThan(0);
    expect(report.durationMs).toBeGreaterThanOrEqual(0);
    analyzer.dispose();
  });

  it("keeps fast-pass role markers when the idle deep scan completes", async () => {
    const analyzer = new PageAnalyzer(document, window);
    analyzer.runQuick();
    analyzer.setRolesActive(true);
    const heading = document.querySelector("h1");
    expect(heading?.hasAttribute(PAGE_ROLE_ATTRIBUTE)).toBe(true);

    analyzer.runDeep();
    await vi.waitFor(() => {
      expect(analyzer.getSnapshot().status).toBe("ready");
      expect(analyzer.getSnapshot().runMode).toBe("deep");
    });

    expect(heading?.hasAttribute(PAGE_ROLE_ATTRIBUTE)).toBe(true);
    analyzer.dispose();
  });
});

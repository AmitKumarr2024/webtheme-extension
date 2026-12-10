import { Logo } from "./Brand";
import { SupportContact } from "./SupportContact";

type LegalDocument = "privacy" | "terms";

const pageByPath: Record<LegalDocument, string> = {
  privacy: "Privacy Policy",
  terms: "Terms",
};

function getDocument(): LegalDocument {
  const path = window.location.pathname.toLowerCase();
  if (path.endsWith("/terms.html")) {
    return "terms";
  }
  return "privacy";
}

function PrivacyContent() {
  return (
    <>
      <p>
        Webpage Bulb stores appearance settings and per-site preferences in
        chrome.storage.local on your device. The extension does not send this
        information to Webpage Bulb or to another service.
      </p>
      <p>
        The extension makes no network requests and uses no analytics. It does
        not collect your browsing activity, sell your data, or share it with
        third parties.
      </p>
      <p>
        The website is a static site hosted on Cloudflare. Cloudflare may keep
        standard server logs to operate and protect the site; the extension does
        not send your settings or browsing activity to the website.
      </p>
      <p>
        Webpage Bulb is currently offered at no cost. This policy will be
        updated before any paid feature is introduced.
      </p>
      <p className="legal-notice">
        <SupportContact />
      </p>
    </>
  );
}

function TermsContent() {
  return (
    <>
      <p>
        Webpage Bulb provides browser appearance controls for supported web
        pages. Use is subject to Chrome and the applicable website's terms.
      </p>
      <h2>Compatibility</h2>
      <p>
        The extension may not work on browser-protected pages, PDF viewers,
        embedded frames, shadow DOM, canvas content, or complex page layouts.
        Theme filters can alter colors and compositing. You can turn the effect
        off for an individual site.
      </p>
      <h2>Availability and changes</h2>
      <p>
        Webpage Bulb is currently offered at no cost. Features and compatibility
        may change as the product is maintained. These terms will be updated
        before any paid feature is introduced.
      </p>
      <h2>Contact</h2>
      <p>
        <SupportContact />
      </p>
    </>
  );
}

export default function LegalPage() {
  const documentType = getDocument();
  const title = pageByPath[documentType];

  return (
    <main className="legal-page">
      <header className="legal-header section-wrap">
        <Logo />
        <a href="/">Back to Webpage Bulb</a>
      </header>
      <article className="legal-content section-wrap">
        <p className="eyebrow">
          <span className="eyebrow__line" />
          WEBPAGE BULB
        </p>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: December 10, 2026</p>
        {documentType === "privacy" && <PrivacyContent />}
        {documentType === "terms" && <TermsContent />}
      </article>
    </main>
  );
}

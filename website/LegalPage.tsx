import { Logo } from "./Brand";

type LegalDocument = "privacy" | "terms" | "refunds";

const pageByPath: Record<LegalDocument, string> = {
  privacy: "Privacy Policy",
  terms: "Terms",
  refunds: "Refund Policy",
};

function getDocument(): LegalDocument {
  const path = window.location.pathname.toLowerCase();
  if (path.endsWith("/terms.html")) {
    return "terms";
  }
  if (path.endsWith("/refunds.html")) {
    return "refunds";
  }
  return "privacy";
}

function PrivacyContent() {
  return (
    <>
      <p>
        Webpage Bulb stores appearance settings and per-site preferences in
        Chrome extension storage on your device.
      </p>
      <p>
        The free release does not include license activation, payment, accounts,
        or online synchronization. Settings are used only to apply the
        appearance choices you make.
      </p>
      <p>
        Webpage Bulb does not collect analytics, make network requests, transmit
        browsing activity or settings, sell data, or share data with third
        parties.
      </p>
      <p>
        If an imported settings backup contains fields not supported by the free
        release, they may remain in local storage but are ignored by this build.
      </p>
      <p className="legal-notice">
        Support contact placeholder: support@example.com. Replace before
        publishing.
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
        The extension is provided as available. Features and compatibility may
        change as the product is maintained. No paid plan or purchase is
        currently offered through this website.
      </p>
      <h2>Contact</h2>
      <p>
        Support contact placeholder:{" "}
        <a href="mailto:support@example.com">support@example.com</a>. Replace
        this placeholder before publishing.
      </p>
    </>
  );
}

function RefundContent() {
  return (
    <>
      <p className="legal-notice">
        Webpage Bulb does not currently accept payments or subscriptions. There
        are no purchases to refund at this time.
      </p>
      <p>
        If paid plans are introduced, the refund and cancellation terms will be
        published here and shown before any checkout is enabled. Do not send
        payment for a plan based on the pricing preview.
      </p>
      <p>
        For questions, contact{" "}
        <a href="mailto:support@example.com">support@example.com</a>. This is a
        placeholder address and must be replaced before launch.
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
        <p className="legal-updated">Last updated: December 9, 2026</p>
        {documentType === "privacy" && <PrivacyContent />}
        {documentType === "terms" && <TermsContent />}
        {documentType === "refunds" && <RefundContent />}
      </article>
    </main>
  );
}

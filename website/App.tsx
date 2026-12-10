import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Command,
  Globe2,
  Menu,
  Monitor,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Logo } from "./Brand";
import { brandIcon } from "./brand-assets";
import { SupportContact } from "./SupportContact";
import { CHROME_STORE_URL, SUPPORT_EMAIL } from "./site-config";

type Theme = "light" | "dark";

function ExtensionCta({
  className,
  icon,
}: {
  className: string;
  icon?: ReactNode;
}) {
  const label = CHROME_STORE_URL
    ? "Add to Chrome"
    : "Coming soon to the Chrome Web Store";

  if (!CHROME_STORE_URL) {
    return (
      <button
        aria-disabled="true"
        className={`${className} is-unavailable`}
        disabled
        type="button"
      >
        {label}
      </button>
    );
  }

  return (
    <a
      className={className}
      href={CHROME_STORE_URL}
      rel="noopener noreferrer"
      target="_blank"
    >
      {label}
      {icon}
    </a>
  );
}

const highlights = [
  {
    icon: ShieldCheck,
    title: "Private by design",
    detail: "Preferences stay on your device.",
  },
  {
    icon: Globe2,
    title: "Made for the open web",
    detail: "Per-site controls on HTTP and HTTPS pages.",
  },
  {
    icon: SlidersHorizontal,
    title: "Your settings, remembered",
    detail: "Dark mode stays on only where you choose.",
  },
];

const features = [
  {
    icon: Moon,
    title: "Dark Mode, Per Site",
    description:
      "Nothing changes until you switch it on for a site. Turn it off whenever you like.",
  },
  {
    icon: Globe2,
    title: "Your choice is remembered",
    description:
      "Your setting is saved for each site. Pages that are already dark are left alone.",
  },
  {
    icon: Monitor,
    title: "Follow your system theme",
    description:
      "An optional global setting follows your device’s light or dark preference.",
  },
  {
    icon: SlidersHorizontal,
    title: "Fine-tune the look",
    description:
      "Adjust brightness and contrast in the popup’s collapsed Fine-tune section.",
  },
  {
    icon: Command,
    title: "A quick keyboard shortcut",
    description: "Toggle dark mode for the current site with Alt+Shift+D.",
  },
  {
    icon: ShieldCheck,
    title: "Private and local",
    description:
      "No account, tracking, analytics, or network requests. Your settings stay on your device.",
  },
];

const questions = [
  {
    question: "Does Webpage Bulb work on every website?",
    answer:
      "It works on many regular HTTP and HTTPS pages, but not every site renders the same way. Browser-protected pages, Chrome Web Store pages, PDF viewers and some local files are unavailable. Iframes, shadow DOM, canvas content and complex layouts may not theme as expected.",
  },
  {
    question: "Does dark mode change every website automatically?",
    answer:
      "No. A site stays in its original colors until you turn dark mode on for it. Your choice is saved per site, and you can switch it off at any time.",
  },
  {
    question: "What happens on a site that is already dark?",
    answer:
      "Webpage Bulb detects already-dark pages and leaves their colors alone to avoid double-inverting them.",
  },
  {
    question: "Can I follow my device’s theme or adjust brightness?",
    answer:
      "Yes. Follow System Theme is an optional global setting. Brightness and contrast sliders are under Fine-tune in the popup.",
  },
  {
    question: "Is my browsing data collected?",
    answer:
      "No. Webpage Bulb makes no network requests and collects no analytics. Appearance settings stay in Chrome storage on your device.",
  },
  {
    question: "How do I contact support?",
    answer: (
      <>
        Email us at <SupportContact />.
      </>
    ),
  },
];

function BrowserPreview() {
  const [theme, setTheme] = useState<Theme>("light");
  const [brightness, setBrightness] = useState(100);

  function toggleTheme(): void {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }

  return (
    <div className="preview-stage">
      <div className="preview-orbit preview-orbit--one" />
      <div className="preview-orbit preview-orbit--two" />
      <div className="preview-window">
        <div className="browser-chrome">
          <div aria-hidden="true" className="browser-dots">
            <i />
            <i />
            <i />
          </div>
          <div className="browser-tab">
            <span className="browser-tab__favicon">f</span>
            fieldnotes.studio
            <X aria-hidden="true" size={11} />
          </div>
          <div aria-hidden="true" className="browser-address">
            <ShieldCheck size={12} />
            fieldnotes.studio
          </div>
          <div className="browser-chrome__spacer" />
          <span className="browser-avatar">A</span>
        </div>

        <div
          aria-label={`Sample website in ${theme} mode`}
          className={`sample-site sample-site--${theme}`}
          role="group"
          style={{ filter: `brightness(${brightness}%)` }}
        >
          <div className="sample-nav">
            <span className="sample-wordmark">FIELDNOTES</span>
            <span className="sample-nav__links">Stories&nbsp;&nbsp; About</span>
            <span className="sample-nav__menu">
              <span />
              <span />
            </span>
          </div>
          <div className="sample-content">
            <div className="sample-label">
              <span />
              DESIGN & DAILY LIFE
            </div>
            <h3>A little more room to think.</h3>
            <p>
              Make your reading space feel like yours. Keep the details that
              matter, soften the ones that do not.
            </p>
            <div className="sample-author">
              <span className="sample-author__avatar">M</span>
              <span>
                <b>Morgan Lee</b>
                <small>6 min read · Today</small>
              </span>
            </div>
            <div aria-hidden="true" className="sample-art">
              <div className="sample-art__sun" />
              <div className="sample-art__hill sample-art__hill--back" />
              <div className="sample-art__hill sample-art__hill--front" />
              <span>01</span>
            </div>
          </div>
        </div>

        <div className="preview-toolbar">
          <span className="preview-toolbar__label">CURRENT SITE PREVIEW</span>
          <span className="preview-toolbar__state">
            {theme === "dark" ? "Dark mode on" : "Original site colors"}
          </span>
        </div>
      </div>

      <aside
        aria-label="Webpage Bulb extension popup preview"
        className="mini-popup"
      >
        <div className="mini-popup__top">
          <span className="mini-popup__brand">
            <img alt="" src={brandIcon} />
            Webpage Bulb
          </span>
          <span aria-label="Enabled" className="mini-status">
            <i />
          </span>
        </div>
        <div className="mini-popup__site">
          <span className="mini-popup__site-icon">f</span>
          <span>
            <small>Current site</small>
            <b>fieldnotes.studio</b>
          </span>
        </div>
        <div className="mini-popup__modes">
          <button
            aria-pressed={theme === "dark"}
            aria-label="Dark mode on this site"
            className={`mini-popup__toggle${theme === "dark" ? " is-active" : ""}`}
            onClick={toggleTheme}
            type="button"
          >
            <span>Dark mode on this site</span>
            <i aria-hidden="true" />
          </button>
        </div>
        <details className="mini-popup__fine-tune">
          <summary>Fine-tune</summary>
          <div className="mini-popup__slider">
            <div className="mini-popup__slider-head">
              <label htmlFor="preview-brightness">Brightness</label>
              <output htmlFor="preview-brightness">{brightness}%</output>
            </div>
            <input
              id="preview-brightness"
              max="120"
              min="60"
              onChange={(event) =>
                setBrightness(Number(event.currentTarget.value))
              }
              type="range"
              value={brightness}
            />
          </div>
        </details>
        <div aria-live="polite" className="mini-popup__state">
          Previewing {theme} mode at {brightness}% brightness
        </div>
      </aside>

      <div className="preview-caption">
        <span className="preview-caption__sparkle">✳</span>
        One tap. A more comfortable web.
      </div>
    </div>
  );
}

function FAQItem({
  question,
  answer,
  index,
  open,
  onToggle,
}: {
  question: string;
  answer: ReactNode;
  index: number;
  open: boolean;
  onToggle: () => void;
}) {
  const panelId = `faq-answer-${index}`;
  const questionId = `faq-question-${index}`;
  return (
    <article className={`faq-item${open ? " faq-item--open" : ""}`}>
      <h3>
        <button
          aria-controls={panelId}
          aria-expanded={open}
          className="faq-question"
          id={questionId}
          onClick={onToggle}
          type="button"
        >
          {question}
          <ChevronDown aria-hidden="true" size={18} />
        </button>
      </h3>
      <div
        aria-hidden={!open}
        aria-labelledby={questionId}
        className="faq-answer"
        id={panelId}
        role="region"
      >
        <div>
          <p>{answer}</p>
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 18);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  function closeMenu(): void {
    setMobileMenuOpen(false);
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header
        className={`site-header${scrolled ? " site-header--scrolled" : ""}`}
      >
        <div className="site-header__inner">
          <Logo />
          <button
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen((open) => !open)}
            type="button"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <nav
            aria-label="Main navigation"
            className={`main-nav${mobileMenuOpen ? " main-nav--open" : ""}`}
          >
            <a href="#features" onClick={closeMenu}>
              Features
            </a>
            <a href="#how-it-works" onClick={closeMenu}>
              How it works
            </a>
            <a href="#faq" onClick={closeMenu}>
              FAQ
            </a>
            <a href={`mailto:${SUPPORT_EMAIL}`} onClick={closeMenu}>
              Contact
            </a>
            <ExtensionCta
              className="nav-cta"
              icon={<ArrowUpRight aria-hidden="true" size={14} />}
            />
          </nav>
        </div>
      </header>

      <main id="main">
        <section aria-labelledby="hero-title" className="hero section-wrap">
          <div className="hero__copy">
            <p className="eyebrow">
              <span className="eyebrow__line" />
              YOUR WEB, YOUR WAY
            </p>
            <h1 id="hero-title">
              Dark mode,
              <br />
              <span className="gradient-text">your terms.</span>
            </h1>
            <p className="hero__description">
              A calmer look for the websites you choose. Nothing changes until
              you turn dark mode on for that site.
            </p>
            <div className="hero__actions">
              <ExtensionCta
                className="button button--primary"
                icon={<ArrowRight aria-hidden="true" size={16} />}
              />
            </div>
            <p className="hero__fineprint">
              No account. No tracking. Your choice per site.
            </p>
          </div>
          <BrowserPreview />
          <div aria-hidden="true" className="hero__ambient" />
        </section>

        <section aria-label="Product highlights" className="highlight-strip">
          <div className="highlight-strip__inner">
            {highlights.map(({ icon: Icon, title, detail }) => (
              <div className="highlight" key={title}>
                <span className="highlight__icon">
                  <Icon aria-hidden="true" size={17} />
                </span>
                <span>
                  <b>{title}</b>
                  <small>{detail}</small>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="features-title"
          className="features-section section-wrap section-space"
          id="features"
        >
          <div className="section-heading">
            <p className="eyebrow">
              <span className="eyebrow__line" />A BETTER WAY TO BROWSE
            </p>
            <div className="section-heading__row">
              <h2 id="features-title">
                Your screen.
                <br />
                <span className="muted-heading">Your rules.</span>
              </h2>
              <p>
                Simple controls for the sites you visit every day. Built for
                comfort, with honest limits where the web gets complicated.
              </p>
            </div>
          </div>
          <div className="feature-grid">
            {features.map(({ icon: Icon, title, description }, index) => (
              <article
                className="feature-card"
                key={title}
                style={{ "--card-index": index } as CSSProperties}
              >
                <div className="feature-card__top">
                  <span className="feature-card__icon">
                    <Icon aria-hidden="true" size={19} />
                  </span>
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
                {index === 0 && (
                  <div
                    aria-hidden="true"
                    className="feature-visual feature-visual--dark"
                  >
                    <div className="feature-visual__sun" />
                    <div className="feature-visual__moon" />
                  </div>
                )}
              </article>
            ))}
          </div>
          <p className="features-note">
            Some pages—especially iframes, canvas content, and complex
            backgrounds—may not theme perfectly.
          </p>
        </section>

        <section
          aria-labelledby="how-title"
          className="how-section section-space"
          id="how-it-works"
        >
          <div className="section-wrap">
            <div className="section-heading section-heading--center">
              <p className="eyebrow">
                <span className="eyebrow__line" />
                UP AND RUNNING IN A MOMENT
              </p>
              <h2 id="how-title">
                A little more <span className="gradient-text">you.</span>
              </h2>
              <p className="section-heading__sub">
                Three simple steps. No account or setup wizard.
              </p>
            </div>
            <div className="steps-grid">
              <article className="step-card">
                <span className="step-number">01</span>
                <div className="step-illustration step-illustration--install">
                  <span className="install-tile">
                    <img alt="" src={brandIcon} />
                  </span>
                  <span className="install-plus">+</span>
                </div>
                <h3>Install the Extension</h3>
                <p>
                  Add Webpage Bulb to Chrome when the Store listing is live.
                </p>
              </article>
              <article className="step-card">
                <span className="step-number">02</span>
                <div className="step-illustration step-illustration--site">
                  <span className="site-window">
                    <i />
                    <i />
                    <i />
                    <b />
                    <em />
                  </span>
                </div>
                <h3>Open Your Favourite Website</h3>
                <p>Nothing changes until you turn dark mode on for a site.</p>
              </article>
              <article className="step-card">
                <span className="step-number">03</span>
                <div className="step-illustration step-illustration--theme">
                  <span className="theme-orb theme-orb--light">
                    <Sun size={20} />
                  </span>
                  <ArrowRight aria-hidden="true" size={18} />
                  <span className="theme-orb theme-orb--dark">
                    <Moon size={20} />
                  </span>
                </div>
                <h3>Turn Dark Mode On</h3>
                <p>One toggle saves your choice for the current website.</p>
              </article>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="faq-title"
          className="faq-section section-space"
          id="faq"
        >
          <div className="section-wrap faq-layout">
            <div className="faq-intro">
              <p className="eyebrow">
                <span className="eyebrow__line" />
                GOOD TO KNOW
              </p>
              <h2 id="faq-title">
                Questions,
                <br />
                <span className="muted-heading">meet answers.</span>
              </h2>
              <p>Clear answers about how Webpage Bulb works today.</p>
              <a href="#install">
                How to get started <ArrowRight aria-hidden="true" size={14} />
              </a>
            </div>
            <div className="faq-list">
              {questions.map(({ question, answer }, index) => (
                <FAQItem
                  answer={answer}
                  index={index}
                  key={question}
                  onToggle={() =>
                    setOpenFaq((current) => (current === index ? null : index))
                  }
                  open={openFaq === index}
                  question={question}
                />
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="install-title"
          className="install-section section-wrap"
          id="install"
        >
          <div className="install-card">
            <div className="install-card__glow" />
            <span className="install-card__icon">
              <img alt="" src={brandIcon} />
            </span>
            <div className="install-card__copy">
              <p className="eyebrow">READY WHEN YOU ARE</p>
              <h2 id="install-title">Make the web feel like yours.</h2>
              <p>
                {CHROME_STORE_URL
                  ? "Install Webpage Bulb from the Chrome Web Store and choose which sites to darken."
                  : "The extension is not available in the Chrome Web Store yet. We’ll update this page when it is ready."}
              </p>
            </div>
            <ExtensionCta
              className="button button--primary"
              icon={<ArrowRight aria-hidden="true" size={15} />}
            />
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="section-wrap">
          <div className="footer-main">
            <div className="footer-brand">
              <Logo />
              <p>Turn dark mode on or off for each site, on your terms.</p>
              <span className="footer-local">
                <ShieldCheck aria-hidden="true" size={14} />
                Private. Local. Yours.
              </span>
            </div>
            <div className="footer-column">
              <h2>Explore</h2>
              <a href="#features">Features</a>
              <a href="#how-it-works">How it works</a>
              <a href="#faq">FAQ</a>
            </div>
            <div className="footer-column">
              <h2>Product</h2>
              <a href="#install">Get the extension</a>
              <a href="privacy.html">Privacy Policy</a>
              <a href="terms.html">Terms</a>
            </div>
            <div className="footer-column footer-support">
              <h2>Say hello</h2>
              <SupportContact />
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Webpage Bulb</span>
            <span>Made for a more comfortable web.</span>
            <a href="#main">Back to top ↑</a>
          </div>
        </div>
      </footer>
    </>
  );
}

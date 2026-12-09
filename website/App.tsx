import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Contrast,
  Globe2,
  Menu,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Logo } from "./Brand";
import { brandIcon } from "./brand-assets";
import { SupportContact } from "./SupportContact";
import {
  CHROME_STORE_URL,
  formatPrice,
  PRICING,
  SUPPORT_EMAIL,
} from "./site-config";

type Theme = "light" | "dark";
const extensionCtaLabel = CHROME_STORE_URL
  ? "Add to Chrome"
  : "Extension coming soon";
const extensionCtaHref = CHROME_STORE_URL || "#install";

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
    detail: "Choose an appearance for each site.",
  },
];

const features = [
  {
    icon: Moon,
    title: "Dark Mode",
    description:
      "Give supported pages a calmer dark appearance with a carefully tuned filter.",
    label: "Included",
    className: "feature-card--wide",
  },
  {
    icon: Sun,
    title: "Force Light Mode",
    description:
      "Bring a light appearance to dark pages when the page-color heuristic detects one.",
    label: "Included",
    className: "",
  },
  {
    icon: Monitor,
    title: "Automatic Theme",
    description:
      "Follow your device's light or dark preference and update as it changes.",
    label: "Included",
    className: "",
  },
  {
    icon: Contrast,
    title: "Brightness & Contrast",
    description:
      "Fine-tune the page with accessible sliders and reset them at any time.",
    label: "Included",
    className: "",
  },
  {
    icon: Palette,
    title: "Custom Themes",
    description:
      "The Pro-capable build includes five presets and best-effort color overrides.",
    label: "Planned Pro",
    className: "",
  },
  {
    icon: BookOpen,
    title: "Reading Mode",
    description:
      "A warm sepia tone and adjustable warmth are implemented in the Pro-capable build.",
    label: "Planned Pro",
    className: "",
  },
  {
    icon: Globe2,
    title: "Per-Website Settings",
    description: "Save a different mode and adjustments for each hostname.",
    label: "Included",
    className: "",
  },
  {
    icon: Sparkles,
    title: "Website Customization",
    description:
      "The Pro-capable build supports custom CSS and color overrides, subject to site styling.",
    label: "Planned Pro",
    className: "feature-card--wide",
  },
];

const plans = [
  {
    name: "Free",
    price: formatPrice(PRICING.free.amount),
    period: PRICING.free.period,
    description: "A thoughtful set of everyday appearance controls.",
    features: [
      "Dark, Light, Auto and Off",
      "Per-website preferences",
      "Brightness and contrast",
      "Private, local settings",
    ],
    action: extensionCtaLabel,
    href: extensionCtaHref,
    featured: false,
  },
  {
    name: "Pro Monthly",
    price: formatPrice(PRICING.proMonthly.amount),
    period: PRICING.proMonthly.period,
    description: "More control, billed monthly when checkout launches.",
    features: [
      "Everything in Free",
      "Five theme presets",
      "Sepia and warm reading tone",
      "Custom colors and site CSS",
      "Extended adjustment ranges",
    ],
    action: "Checkout coming soon",
    href: undefined,
    featured: false,
  },
  {
    name: "Pro Yearly",
    price: formatPrice(PRICING.proYearly.amount),
    period: PRICING.proYearly.period,
    description: "The planned best-value way to personalize the web.",
    features: [
      "Everything in Free",
      "Five theme presets",
      "Sepia and warm reading tone",
      "Custom colors and site CSS",
      "Extended adjustment ranges",
    ],
    action: "Checkout coming soon",
    href: undefined,
    featured: true,
  },
];

const questions = [
  {
    question: "Does Webpage Bulb work on every website?",
    answer:
      "It works on many regular HTTP and HTTPS pages, but not every site renders the same way. Browser-protected pages, Chrome Web Store pages, PDF viewers and some local files are unavailable. Iframes, shadow DOM, canvas content and complex layouts may not theme as expected.",
  },
  {
    question: "Can I switch between Dark and Light Mode?",
    answer:
      "Yes. Choose Dark, Light, Auto or Off for a site. Auto follows your operating system's light/dark preference. The filter approach can have visual side effects on some pages.",
  },
  {
    question: "Does it remember my website preferences?",
    answer:
      "Yes. Per-site and global appearance settings are saved in Chrome extension storage on your device and applied on later visits.",
  },
  {
    question: "What is included in Pro?",
    answer:
      "The Pro-capable code includes five presets, custom colors, per-site custom CSS, sepia warmth and extended brightness/contrast ranges. Pro checkout is not available yet, so these controls are not part of the current free release.",
  },
  {
    question: "Can I cancel my subscription?",
    answer:
      "There are no active subscriptions or purchases yet. Billing and cancellation will be explained before checkout is enabled.",
  },
  {
    question: "How do I activate Pro after purchasing?",
    answer:
      "Pro is not available for purchase or activation yet. Please do not send payment; activation instructions will be published when billing is ready.",
  },
  {
    question: "Is my browsing data collected?",
    answer:
      "No. Webpage Bulb makes no network requests and collects no analytics. Appearance settings stay in Chrome storage on your device.",
  },
  {
    question: "How do I contact support?",
    answer: SUPPORT_EMAIL ? (
      <>
        Email us at <SupportContact />.
      </>
    ) : (
      "Support email is not configured yet."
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
          <span className="preview-toolbar__label">TRY THE THEME</span>
          <div aria-label="Preview theme" className="theme-toggle">
            <button
              aria-label="Preview light mode"
              aria-pressed={theme === "light"}
              className={theme === "light" ? "is-active" : ""}
              onClick={() => setTheme("light")}
              type="button"
            >
              <Sun aria-hidden="true" size={13} />
              Light
            </button>
            <button
              aria-label={`Switch preview to ${theme === "light" ? "dark" : "light"} mode`}
              aria-pressed={theme === "dark"}
              className="theme-toggle__switch"
              onClick={toggleTheme}
              type="button"
            >
              <span />
            </button>
            <button
              aria-label="Preview dark mode"
              aria-pressed={theme === "dark"}
              className={theme === "dark" ? "is-active" : ""}
              onClick={() => setTheme("dark")}
              type="button"
            >
              <Moon aria-hidden="true" size={13} />
              Dark
            </button>
          </div>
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
            aria-pressed={theme === "light"}
            className={theme === "light" ? "is-active" : ""}
            onClick={() => setTheme("light")}
            type="button"
          >
            <Sun size={13} />
            Light
          </button>
          <button
            aria-pressed={theme === "dark"}
            className={theme === "dark" ? "is-active" : ""}
            onClick={() => setTheme("dark")}
            type="button"
          >
            <Moon size={13} />
            Dark
          </button>
        </div>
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
            <a href="#pricing" onClick={closeMenu}>
              Pricing
            </a>
            <a href="#faq" onClick={closeMenu}>
              FAQ
            </a>
            <a
              className="nav-cta"
              href={extensionCtaHref}
              onClick={closeMenu}
              rel={CHROME_STORE_URL ? "noopener noreferrer" : undefined}
              target={CHROME_STORE_URL ? "_blank" : undefined}
            >
              {extensionCtaLabel}
              <ArrowUpRight aria-hidden="true" size={14} />
            </a>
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
              Your Websites.
              <br />
              Your <span className="gradient-text">Perfect Theme.</span>
            </h1>
            <p className="hero__description">
              Take control of how you browse. Transform websites with Dark Mode,
              Light Mode and personalized appearance controls.
            </p>
            <div className="hero__actions">
              <a
                className="button button--primary"
                href={extensionCtaHref}
                rel={CHROME_STORE_URL ? "noopener noreferrer" : undefined}
                target={CHROME_STORE_URL ? "_blank" : undefined}
              >
                {extensionCtaLabel}
                <ArrowRight aria-hidden="true" size={16} />
              </a>
              <a className="button button--secondary" href="#pricing">
                Explore Pro
                <ArrowDown aria-hidden="true" size={15} />
              </a>
            </div>
            <p className="hero__fineprint">
              No account. No tracking. Just a more personal web.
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
            {features.map(
              ({ icon: Icon, title, description, label, className }, index) => (
                <article
                  className={`feature-card ${className}`}
                  key={title}
                  style={{ "--card-index": index } as CSSProperties}
                >
                  <div className="feature-card__top">
                    <span className="feature-card__icon">
                      <Icon aria-hidden="true" size={19} />
                    </span>
                    <span
                      className={`feature-label${label === "Planned Pro" ? " feature-label--planned" : ""}`}
                    >
                      {label === "Included" ? (
                        <Check aria-hidden="true" size={11} />
                      ) : (
                        <Sparkles aria-hidden="true" size={11} />
                      )}
                      {label}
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
                  {index === 7 && (
                    <div aria-hidden="true" className="code-lines">
                      <span>
                        <i>body</i> <b>{"{"}</b>
                      </span>
                      <span>
                        &nbsp;&nbsp;color: <em>#e8e4f2</em>;
                      </span>
                      <span>
                        &nbsp;&nbsp;background: <em>#100c20</em>;
                      </span>
                      <span>
                        <b>{"}"}</b>
                      </span>
                    </div>
                  )}
                </article>
              ),
            )}
          </div>
          <p className="features-note">
            “Planned Pro” items are implemented in the internal Pro-capable
            build; checkout and Pro activation are not available yet.
          </p>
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
                <p>Your saved preference applies automatically on web pages.</p>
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
                <h3>Choose Your Perfect Theme</h3>
                <p>
                  Pick a mode, fine-tune it, and keep it just for that site.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="pricing-title"
          className="pricing-section section-wrap section-space"
          id="pricing"
        >
          <div className="section-heading section-heading--center">
            <p className="eyebrow">
              <span className="eyebrow__line" />
              NO SURPRISES
            </p>
            <h2 id="pricing-title">Simple Pricing. Better Browsing.</h2>
            <p className="section-heading__sub">
              Start free. Upgrade when you want more control.
            </p>
          </div>
          <div className="pricing-notice" role="note">
            <CircleHelp aria-hidden="true" size={16} />
            <span>
              Pro prices are planned. Checkout and subscriptions are not
              available yet—please do not send payment.
            </span>
          </div>
          <div className="pricing-grid">
            {plans.map((plan) => (
              <article
                className={`price-card${plan.featured ? " price-card--featured" : ""}`}
                key={plan.name}
              >
                {plan.featured && (
                  <span className="best-value">BEST VALUE</span>
                )}
                <div className="price-card__heading">
                  <span>{plan.name}</span>
                  {plan.featured && <Sparkles aria-hidden="true" size={15} />}
                </div>
                {plan.name.startsWith("Pro") && (
                  <span className="price-card__availability">Coming soon</span>
                )}
                <p className="price-card__description">{plan.description}</p>
                <div className="price">
                  <strong>{plan.price}</strong>
                  <span>{plan.period}</span>
                </div>
                <ul className="price-features">
                  {plan.features.map((feature) => (
                    <li key={feature}>
                      <Check aria-hidden="true" size={15} />
                      {feature}
                    </li>
                  ))}
                </ul>
                {plan.href ? (
                  <a
                    className="button button--primary price-card__cta"
                    href={plan.href}
                  >
                    {plan.action}
                    <ArrowRight aria-hidden="true" size={15} />
                  </a>
                ) : (
                  <button
                    aria-disabled="true"
                    className="button button--disabled price-card__cta"
                    disabled
                    type="button"
                  >
                    {plan.action}
                  </button>
                )}
              </article>
            ))}
          </div>
          <p className="pricing-footnote">
            No charges are taken. Subscription terms and cancellation details
            will be published before billing opens.
          </p>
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
                The Chrome Web Store listing is not live yet. We’ll update this
                page when the extension is available to install.
              </p>
            </div>
            <a className="button button--primary" href="#how-it-works">
              See how it works
              <ArrowRight aria-hidden="true" size={15} />
            </a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="section-wrap">
          <div className="footer-main">
            <div className="footer-brand">
              <Logo />
              <p>
                Dark, Light and Auto appearance controls for a more personal
                web.
              </p>
              <span className="footer-local">
                <ShieldCheck aria-hidden="true" size={14} />
                Private. Local. Yours.
              </span>
            </div>
            <div className="footer-column">
              <h2>Explore</h2>
              <a href="#features">Features</a>
              <a href="#how-it-works">How it works</a>
              <a href="#pricing">Pricing</a>
              <a href="#faq">FAQ</a>
            </div>
            <div className="footer-column">
              <h2>Product</h2>
              <a
                href={CHROME_STORE_URL || "#install"}
                rel={CHROME_STORE_URL ? "noopener noreferrer" : undefined}
                target={CHROME_STORE_URL ? "_blank" : undefined}
              >
                {CHROME_STORE_URL
                  ? "Chrome Web Store"
                  : "Chrome Web Store — coming soon"}
              </a>
              <a href="#pricing">Pro plans</a>
              <a href="privacy.html">Privacy Policy</a>
              <a href="terms.html">Terms</a>
              <a href="refunds.html">Refund Policy</a>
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

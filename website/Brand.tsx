import { brandIcon } from "./brand-assets";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <a
      aria-label="Webpage Bulb home"
      className={`brand${small ? " brand--small" : ""}`}
      href="/"
    >
      <img alt="" className="brand__icon" src={brandIcon} />
      <span className="brand__name">
        webpage<span>bulb</span>
      </span>
    </a>
  );
}

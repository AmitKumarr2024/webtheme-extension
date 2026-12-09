import { SUPPORT_EMAIL } from "./site-config";

export function SupportContact() {
  if (!SUPPORT_EMAIL) {
    return <span>Support email is not configured yet.</span>;
  }

  return <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
}

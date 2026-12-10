import { SUPPORT_EMAIL } from "./site-config";

export function SupportContact() {
  return <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
}

export const SITE_URL = "https://webpage-bulb.readzio-official.workers.dev";
export const SUPPORT_EMAIL = "";
export const CHROME_STORE_URL = "";

export const PRICING = {
  currencySymbol: "₹",
  free: { amount: 0, period: "forever" },
  proMonthly: { amount: 150, period: "/ month" },
  proYearly: { amount: 699, period: "/ year" },
} as const;

export function formatPrice(amount: number): string {
  return `${PRICING.currencySymbol}${amount}`;
}

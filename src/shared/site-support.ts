export function getSupportedHostname(tabUrl: string): string | undefined {
  let url: URL;
  try {
    url = new URL(tabUrl);
  } catch {
    return undefined;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return undefined;
  }

  const isWebStore =
    url.hostname === "chromewebstore.google.com" ||
    (url.hostname === "chrome.google.com" &&
      url.pathname.startsWith("/webstore"));
  const isPdf = url.pathname.toLowerCase().endsWith(".pdf");
  return isWebStore || isPdf ? undefined : url.hostname.toLowerCase();
}

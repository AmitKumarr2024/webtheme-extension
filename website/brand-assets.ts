import bulbIcon from "../public/icons/icon128.png";

export const brandIcon = bulbIcon;

export function setBrandFavicon(): void {
  const icon = document.createElement("link");
  icon.rel = "icon";
  icon.type = "image/png";
  icon.href = brandIcon;
  document.head.append(icon);
}

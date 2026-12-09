import { createRoot } from "react-dom/client";
import "./style.css";
import LegalPage from "./LegalPage";
import { setBrandFavicon } from "./brand-assets";

setBrandFavicon();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing legal page root.");
}

createRoot(rootElement).render(<LegalPage />);

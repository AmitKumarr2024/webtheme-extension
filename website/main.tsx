import { createRoot } from "react-dom/client";
import "./style.css";
import App from "./App";
import { setBrandFavicon } from "./brand-assets";

setBrandFavicon();

document.title = "Webpage Bulb — Your web, your way";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Missing website app root.");
}

createRoot(rootElement).render(<App />);

import { t } from "@shared/i18n";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./style.css";

document.title = t("extensionName");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

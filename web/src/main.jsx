import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App.jsx";
import { AuthProvider } from "./state/AuthContext.jsx";
import "./styles.css";
import "./static-features.css";
import "./learning-features.css";
import "./markdown-preview.css";
import "./journal.css";
import "./integration.css";
import "./theme.css";
import "./theme-overrides.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><AuthProvider><App /></AuthProvider></React.StrictMode>,
);

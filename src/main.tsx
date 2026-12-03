import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/press-start-2p/latin-400.css";
import "./styles/base.css";

const Page = /^\/admin(?:\/|$)/.test(location.pathname)
  ? lazy(() => import("./pages/Admin"))
  : lazy(() => import("./pages/Public"));

createRoot(document.getElementById("root")!).render(<React.StrictMode><Suspense fallback={<p role="status">Loading CET Gaming League…</p>}><Page /></Suspense></React.StrictMode>);

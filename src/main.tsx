import React, { lazy, Suspense, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/press-start-2p/latin-400.css";
import "./styles/base.css";

const loadPage = /^\/admin(?:\/|$)/.test(location.pathname)
  ? () => import("./pages/Admin")
  : /^\/passes(?:\/|$)/.test(location.pathname)
    ? () => import("./pages/Passes")
    : /^\/tournament(?:\/|$)/.test(location.pathname)
      ? () => import("./pages/Tournament")
      : () => import("./pages/Public");

const Page = lazy(() => loadPage().catch(() => ({ default: PageLoadError })));

function PageLoadError() {
  return <main className="page-load-error">
    <h1>CET Gaming League could not load</h1>
    <button type="button" onClick={() => location.reload()}>Reload page</button>
  </main>;
}

function LoadedPage() {
  useLayoutEffect(() => {
    document.getElementById("arcade-boot")?.remove();
  }, []);
  return <Page />;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><Suspense fallback={null}><LoadedPage /></Suspense></React.StrictMode>,
);

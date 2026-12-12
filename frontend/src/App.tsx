import { BrowserRouter, Route, Routes } from "react-router-dom";

import { SiteHeader } from "@/components/layout/SiteHeader";
import HomePage from "@/pages/HomePage";
import SubmitReportPage from "@/pages/SubmitReportPage";
import TrendsPage from "@/pages/TrendsPage";

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-dvh bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Skip to content
        </a>
        <SiteHeader />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/submit" element={<SubmitReportPage />} />
          <Route path="/trends" element={<TrendsPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

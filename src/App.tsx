import { useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import Overview from "./pages/Overview";
import InspectImage from "./pages/InspectImage";
import InspectionHistory from "./pages/InspectionHistory";
import ModelInsights from "./pages/ModelInsights";

const PAGE_TITLES: Record<string, string> = {
  "/": "QC Overview",
  "/inspect": "Inspect Image",
  "/history": "Inspection History",
  "/model-insights": "Model Insights",
};

function AppShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const title = PAGE_TITLES[location.pathname] ?? "DefectVision";

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ fontFamily: "'Inter', sans-serif", backgroundColor: "#F1F5F9" }}
    >
      {/* Sidebar */}
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar onMenuOpen={() => setSidebarOpen(true)} title={title} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/inspect" element={<InspectImage />} />
            <Route path="/history" element={<InspectionHistory />} />
            <Route path="/model-insights" element={<ModelInsights />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

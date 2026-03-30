import { Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "./components/ToastProvider";
import { Navbar } from "./components/Navbar";
import { LandingPage } from "./pages/LandingPage";
import { GeneratorPage } from "./pages/GeneratorPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";

export default function App() {
  return (
    <ToastProvider>
      <div className="min-h-screen">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 pb-12 pt-6">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/generator" element={<GeneratorPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </ToastProvider>
  );
}


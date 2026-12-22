import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { IncidentsPage } from "./pages/IncidentsPage";
import { NewInvestigationPage } from "./pages/NewInvestigationPage";
import { IncidentDetailsPage } from "./pages/IncidentDetailsPage";
import { InvestigationWorkspacePage } from "./pages/InvestigationWorkspacePage";
import { EvidenceExplorerPage } from "./pages/EvidenceExplorerPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/new" element={<NewInvestigationPage />} />
          <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
          <Route path="/incidents/:id/investigation" element={<InvestigationWorkspacePage />} />
          <Route path="/evidence" element={<EvidenceExplorerPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

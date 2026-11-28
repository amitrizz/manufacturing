import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TasksPage } from './pages/TasksPage';
import { ProductionPage } from './pages/ProductionPage';
import { MachinesPage } from './pages/MachinesPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { QualityPage } from './pages/QualityPage';
import { InventoryPage } from './pages/InventoryPage';
import { ProductsPage } from './pages/ProductsPage';
import { FinishedGoodsPage } from './pages/FinishedGoodsPage';
import { PurchasePage } from './pages/PurchasePage';
import { DispatchPage } from './pages/DispatchPage';
import { StaffPage } from './pages/StaffPage';
import { ReportsPage } from './pages/ReportsPage';
import { NotificationsPage, RolesPage, SettingsPage } from './pages/RolesAndSettingsPages';

function ProtectedRoutes() {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

function ToastContainer() {
  const { toasts } = useApp();
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lg ${
            t.type === 'error'
              ? 'bg-rose-600'
              : t.type === 'success'
              ? 'bg-emerald-600'
              : 'bg-slate-900'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/production" element={<ProductionPage />} />
            <Route path="/machines" element={<MachinesPage />} />
            <Route path="/maintenance" element={<MaintenancePage />} />
            <Route path="/quality" element={<QualityPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/finished-goods" element={<FinishedGoodsPage />} />
            <Route path="/purchase" element={<PurchasePage />} />
            <Route path="/dispatch" element={<DispatchPage />} />
            <Route path="/staff" element={<StaffPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/roles" element={<RolesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastContainer />
    </AppProvider>
  );
}

export default App;


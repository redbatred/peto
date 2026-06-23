import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import { RealtimeProvider } from './lib/realtime';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Users } from './pages/Users';
import { UserDetail } from './pages/UserDetail';
import { PetDetail } from './pages/PetDetail';
import { Businesses } from './pages/Businesses';
import { BusinessDetail } from './pages/BusinessDetail';
import { Bookings } from './pages/Bookings';
import { Reports } from './pages/Reports';
import { Waitlist } from './pages/Waitlist';
import { Audit } from './pages/Audit';
import { Live } from './pages/Live';
import { Settings } from './pages/Settings';
import { Commissions } from './pages/Commissions';
import { CommissionDetail } from './pages/CommissionDetail';

const Guarded: React.FC = () => {
  const { admin, ready } = useAuth();
  if (!ready) return <div className="login-wrap"><Spinner /></div>;
  if (!admin) return <Login />;
  return (
    <RealtimeProvider>
      <Layout />
    </RealtimeProvider>
  );
};

export const App: React.FC = () => (
  <AuthProvider>
    <BrowserRouter basename={import.meta.env.VITE_BASE_PATH ?? '/admin'}>
      <Routes>
        <Route element={<Guarded />}>
          <Route index element={<Dashboard />} />
          <Route path="users" element={<Users />} />
          <Route path="users/:id" element={<UserDetail />} />
          <Route path="pets/:id" element={<PetDetail />} />
          <Route path="businesses" element={<Businesses />} />
          <Route path="businesses/:id" element={<BusinessDetail />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="reports" element={<Reports />} />
          <Route path="waitlist" element={<Waitlist />} />
          <Route path="audit" element={<Audit />} />
          <Route path="live" element={<Live />} />
          <Route path="commissions" element={<Commissions />} />
          <Route path="commissions/:clinicId" element={<CommissionDetail />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);

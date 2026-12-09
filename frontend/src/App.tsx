import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AppStoreProvider } from './context/AppStoreContext';
import { Layout } from './components/Layout';
import { authRoutes } from './features/auth/auth.routes';
import { campaignRoutes } from './features/campaigns/campaigns.routes';
import { donorRoutes } from './features/donor/donor.routes';
import { volunteerRoutes } from './features/volunteer/volunteer.routes';
import { beneficiaryRoutes } from './features/beneficiary/beneficiary.routes';
import { adminRoutes } from './features/admin/admin.routes';
import { accountantRoutes } from './features/accountant/accountant.routes';

/**
 * App.tsx — Gom mảng route từ 6 phân hệ độc lập (khóa cứng sau Phase 0 để 5 thành viên không conflict Git).
 */
const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/campaigns" replace /> },
      ...authRoutes,
      ...campaignRoutes,
      ...donorRoutes,
      ...volunteerRoutes,
      ...beneficiaryRoutes,
      ...adminRoutes,
      ...accountantRoutes,
      { path: '*', element: <Navigate to="/campaigns" replace /> },
    ],
  },
]);

export const App: React.FC = () => {
  return (
    <AppStoreProvider>
      <RouterProvider router={router} />
    </AppStoreProvider>
  );
};

export default App;

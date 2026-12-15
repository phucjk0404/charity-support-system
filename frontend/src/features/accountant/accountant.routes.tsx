import { RouteObject } from 'react-router-dom';
import { RoleGuard } from '../../components/RoleGuard';
import { FinancialReportForm } from './FinancialReportForm';

export const accountantRoutes: RouteObject[] = [
  {
    path: '/accountant/reports',
    element: (
      <RoleGuard allowedRoles={['ACCOUNTANT']}>
        <FinancialReportForm />
      </RoleGuard>
    ),
  },
];

import { RouteObject } from 'react-router-dom';
import { FinancialReportForm } from './FinancialReportForm';

export const accountantRoutes: RouteObject[] = [
  { path: '/accountant/reports', element: <FinancialReportForm /> },
];

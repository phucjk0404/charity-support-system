import { RouteObject } from 'react-router-dom';
import { SupportRequestForm } from './SupportRequestForm';
import { SupportRequestListForm } from './SupportRequestListForm';
import { SupportHistoryForm } from './SupportHistoryForm';

export const beneficiaryRoutes: RouteObject[] = [
  { path: '/beneficiary/request', element: <SupportRequestForm /> },
  { path: '/beneficiary/requests', element: <SupportRequestListForm /> },
  { path: '/beneficiary/history', element: <SupportHistoryForm /> },
];

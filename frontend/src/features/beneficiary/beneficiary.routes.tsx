import { RouteObject } from 'react-router-dom';
import { RoleGuard } from '../../components/RoleGuard';
import { SupportRequestForm } from './SupportRequestForm';
import { SupportRequestListForm } from './SupportRequestListForm';
import { SupportHistoryForm } from './SupportHistoryForm';

export const beneficiaryRoutes: RouteObject[] = [
  {
    path: '/beneficiary/request',
    element: (
      <RoleGuard allowedRoles={['BENEFICIARY']}>
        <SupportRequestForm />
      </RoleGuard>
    ),
  },
  {
    path: '/beneficiary/requests',
    element: (
      <RoleGuard allowedRoles={['BENEFICIARY']}>
        <SupportRequestListForm />
      </RoleGuard>
    ),
  },
  {
    path: '/beneficiary/history',
    element: (
      <RoleGuard allowedRoles={['BENEFICIARY']}>
        <SupportHistoryForm />
      </RoleGuard>
    ),
  },
];

import { RouteObject } from 'react-router-dom';
import { RoleGuard } from '../../components/RoleGuard';
import { DonationForm } from './DonationForm';
import { DonationPaymentForm } from './DonationPaymentForm';
import { DonationHistoryForm } from './DonationHistoryForm';

export const donorRoutes: RouteObject[] = [
  {
    path: '/donor/donate',
    element: (
      <RoleGuard allowedRoles={['DONOR']}>
        <DonationForm />
      </RoleGuard>
    ),
  },
  {
    path: '/donor/payment/:txnId',
    element: (
      <RoleGuard allowedRoles={['DONOR']}>
        <DonationPaymentForm />
      </RoleGuard>
    ),
  },
  {
    path: '/donor/history',
    element: (
      <RoleGuard allowedRoles={['DONOR']}>
        <DonationHistoryForm />
      </RoleGuard>
    ),
  },
];

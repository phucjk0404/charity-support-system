import { RouteObject } from 'react-router-dom';
import { DonationForm } from './DonationForm';
import { DonationPaymentForm } from './DonationPaymentForm';
import { DonationHistoryForm } from './DonationHistoryForm';

export const donorRoutes: RouteObject[] = [
  { path: '/donor/donate', element: <DonationForm /> },
  { path: '/donor/payment/:txnId', element: <DonationPaymentForm /> },
  { path: '/donor/history', element: <DonationHistoryForm /> },
];

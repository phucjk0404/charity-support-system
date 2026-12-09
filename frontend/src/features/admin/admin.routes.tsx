import { RouteObject } from 'react-router-dom';
import { UserManagementForm } from './UserManagementForm';
import { CampaignManagementForm } from './CampaignManagementForm';
import { VolunteerReviewForm } from './VolunteerReviewForm';
import { SupportReviewForm } from './SupportReviewForm';

export const adminRoutes: RouteObject[] = [
  { path: '/admin/users', element: <UserManagementForm /> },
  { path: '/admin/campaigns', element: <CampaignManagementForm /> },
  { path: '/admin/review-volunteers', element: <VolunteerReviewForm /> },
  { path: '/admin/review-support', element: <SupportReviewForm /> },
];

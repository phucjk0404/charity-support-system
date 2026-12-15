import { RouteObject } from 'react-router-dom';
import { RoleGuard } from '../../components/RoleGuard';
import { UserManagementForm } from './UserManagementForm';
import { CampaignManagementForm } from './CampaignManagementForm';
import { VolunteerReviewForm } from './VolunteerReviewForm';
import { SupportReviewForm } from './SupportReviewForm';

export const adminRoutes: RouteObject[] = [
  {
    path: '/admin/users',
    element: (
      <RoleGuard allowedRoles={['ADMIN']}>
        <UserManagementForm />
      </RoleGuard>
    ),
  },
  {
    path: '/admin/campaigns',
    element: (
      <RoleGuard allowedRoles={['ADMIN']}>
        <CampaignManagementForm />
      </RoleGuard>
    ),
  },
  {
    path: '/admin/review-volunteers',
    element: (
      <RoleGuard allowedRoles={['ADMIN']}>
        <VolunteerReviewForm />
      </RoleGuard>
    ),
  },
  {
    path: '/admin/review-support',
    element: (
      <RoleGuard allowedRoles={['ADMIN']}>
        <SupportReviewForm />
      </RoleGuard>
    ),
  },
];

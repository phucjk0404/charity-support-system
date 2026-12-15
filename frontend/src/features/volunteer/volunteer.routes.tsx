import { RouteObject } from 'react-router-dom';
import { RoleGuard } from '../../components/RoleGuard';
import { VolunteerRegistrationForm } from './VolunteerRegistrationForm';
import { RegisteredCampaignListForm } from './RegisteredCampaignListForm';
import { ParticipationHistoryForm } from './ParticipationHistoryForm';

export const volunteerRoutes: RouteObject[] = [
  {
    path: '/volunteer/register',
    element: (
      <RoleGuard allowedRoles={['VOLUNTEER']}>
        <VolunteerRegistrationForm />
      </RoleGuard>
    ),
  },
  {
    path: '/volunteer/registered',
    element: (
      <RoleGuard allowedRoles={['VOLUNTEER']}>
        <RegisteredCampaignListForm />
      </RoleGuard>
    ),
  },
  {
    path: '/volunteer/history',
    element: (
      <RoleGuard allowedRoles={['VOLUNTEER']}>
        <ParticipationHistoryForm />
      </RoleGuard>
    ),
  },
];

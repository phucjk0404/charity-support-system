import { RouteObject } from 'react-router-dom';
import { VolunteerRegistrationForm } from './VolunteerRegistrationForm';
import { RegisteredCampaignListForm } from './RegisteredCampaignListForm';
import { ParticipationHistoryForm } from './ParticipationHistoryForm';

export const volunteerRoutes: RouteObject[] = [
  { path: '/volunteer/register', element: <VolunteerRegistrationForm /> },
  { path: '/volunteer/registered', element: <RegisteredCampaignListForm /> },
  { path: '/volunteer/history', element: <ParticipationHistoryForm /> },
];

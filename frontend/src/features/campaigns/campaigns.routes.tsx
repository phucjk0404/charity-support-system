import { RouteObject } from 'react-router-dom';
import { CampaignListForm } from './CampaignListForm';
import { CampaignDetailForm } from './CampaignDetailForm';

export const campaignRoutes: RouteObject[] = [
  { path: '/campaigns', element: <CampaignListForm /> },
  { path: '/campaigns/:id', element: <CampaignDetailForm /> },
];

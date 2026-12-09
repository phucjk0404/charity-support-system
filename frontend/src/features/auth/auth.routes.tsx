import { RouteObject } from 'react-router-dom';
import { SignInForm } from './SignInForm';
import { SignUpForm } from './SignUpForm';
import { ForgotPasswordForm } from './ForgotPasswordForm';

export const authRoutes: RouteObject[] = [
  { path: '/auth/signin', element: <SignInForm /> },
  { path: '/auth/signup', element: <SignUpForm /> },
  { path: '/auth/forgot-password', element: <ForgotPasswordForm /> },
];

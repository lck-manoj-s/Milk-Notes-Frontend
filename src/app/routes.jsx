import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { homePathFor, useAuth } from '../shared/auth-context.js';

export function RequireAuth({ roles }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(session.role)) {
    return <Navigate to={homePathFor(session.role)} replace />;
  }
  return <Outlet />;
}

export function GuestOnly() {
  const { session } = useAuth();
  if (session) return <Navigate to={homePathFor(session.role)} replace />;
  return <Outlet />;
}

export function RootRedirect() {
  const { session } = useAuth();
  return <Navigate to={session ? homePathFor(session.role) : '/login'} replace />;
}

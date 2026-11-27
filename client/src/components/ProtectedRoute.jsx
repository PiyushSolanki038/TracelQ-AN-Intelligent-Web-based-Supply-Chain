import { Navigate, useLocation } from 'react-router-dom';
import Landing from '@/pages/Landing';
import { ShieldOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { EmptyState, Spinner } from './ui';

// UI guard only — real enforcement is in the Express backend
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="grid h-screen place-items-center"><Spinner size={22} /></div>;
  if (!user) return loc.pathname === '/' ? <Landing /> : <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <div className="card"><EmptyState icon={ShieldOff} title="Access restricted" text="Your role does not have permission to view this page." /></div>;
  return children;
}

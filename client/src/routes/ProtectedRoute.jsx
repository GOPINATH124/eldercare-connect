import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Forbidden } from '../pages/Forbidden';

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main style={{ padding: '40px 16px', textAlign: 'center' }}>
        Loading your day sheet...
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Forbidden />;
  }

  return children;
}

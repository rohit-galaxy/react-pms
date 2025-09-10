import { Navigate } from 'react-router-dom';
import { useContext } from 'react';
import AuthContext from './AuthContext';

const ProtectedRoute = ({ children, roles }) => {
  const { auth } = useContext(AuthContext);

  if (!auth.user) {
    return <Navigate to="/login" />;
  }

  if (roles && !roles.includes(auth.user.is_admin ? 'admin' : 'user')) {
    return <Navigate to="/unauthorized" />;
  }

  return children;
};

export default ProtectedRoute;

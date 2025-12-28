import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Auth from './screens/Auth';
import Dashboard from './screens/Dashboard';
import WorkoutTracker from './screens/WorkoutTracker';
import { User } from './types';

const AppContent: React.FC = () => {
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('jwt_token'));
  const location = useLocation();

  // Sync auth state with localStorage on navigation
  useEffect(() => {
    setIsAuthenticated(!!localStorage.getItem('jwt_token'));
  }, [location]);

  const handleLogin = (userData: User, token: string) => {
    localStorage.setItem('jwt_token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user');
    localStorage.removeItem('activeSession');
    setUser(null);
    setIsAuthenticated(false);
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7]">
      <Routes>
        <Route 
          path="/auth" 
          element={isAuthenticated ? <Navigate to="/" replace /> : <Auth onLogin={handleLogin} />} 
        />
        <Route 
          path="/" 
          element={
            isAuthenticated ? (
              <Dashboard user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/auth" replace />
            )
          } 
        />
        <Route 
          path="/workout" 
          element={isAuthenticated ? <WorkoutTracker /> : <Navigate to="/auth" replace />} 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <Router>
      <AppContent />
    </Router>
  );
};

export default App;

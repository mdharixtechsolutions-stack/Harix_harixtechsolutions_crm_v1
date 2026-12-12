import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentStoredUser());
  const [isLoading, setIsLoading] = useState(false);

  const login = async (username, password) => {
    setIsLoading(true);
    try {
      const res = await authService.login(username, password);
      setIsLoading(false);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        authService.setStoredUser(res.user);
        return res;
      }
      return { success: false, message: res.message || 'Login failed' };
    } catch (err) {
      setIsLoading(false);
      return { success: false, message: err.message };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    authService.setStoredUser(null);
  };

  return (
    <AuthContext.Provider value={{ currentUser, setCurrentUser, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;

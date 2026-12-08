import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/endpoints';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('to_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('to_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('to_token')));

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('to_token')) {
      setLoading(false);
      return null;
    }
    try {
      const profile = await authApi.getProfile();
      setUser(profile);
      localStorage.setItem('to_user', JSON.stringify(profile));
      return profile;
    } catch {
      localStorage.removeItem('to_token');
      localStorage.removeItem('to_user');
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('to_token', data.token);
    localStorage.setItem('to_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    localStorage.setItem('to_token', data.token);
    localStorage.setItem('to_user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      if (token) await authApi.logout();
    } catch {
      // ignore network error on logout
    } finally {
      localStorage.removeItem('to_token');
      localStorage.removeItem('to_user');
      setToken(null);
      setUser(null);
    }
  };

  const updateProfileState = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('to_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshProfile,
        updateProfileState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

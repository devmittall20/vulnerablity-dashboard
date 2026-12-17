import React, { createContext, useState } from 'react';
import axios from 'axios';

export const AuthContext = createContext(null);
const API = '/api';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading] = useState(false);

  const login = async (email, password, organizationId) => {
    try {
      const response = await axios.post(`${API}/auth/login`, { email, password, ...(organizationId ? { organizationId } : {}) });
      setToken(response.data.token);
      setUser(response.data.user);
      return { success: true, workspaces: response.data.workspaces || [] };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Login failed.' };
    }
  };

  const register = async (name, email, password) => {
    try {
      await axios.post(`${API}/auth/register`, { name, email, password });
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Registration failed.' };
    }
  };

  const switchWorkspace = async organizationId => {
    try {
      const response = await axios.post(`${API}/workspaces/switch`, { organizationId }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setToken(response.data.token);
      setUser(response.data.user);
      return { success: true };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || 'Unable to switch workspace.' };
    }
  };

  const logout = () => { setToken(null); setUser(null); };
  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, switchWorkspace }}>
      {children}
    </AuthContext.Provider>
  );
};

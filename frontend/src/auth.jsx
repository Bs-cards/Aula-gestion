import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    api.get('/auth/me').then((r) => setUser(r.usuario)).catch(() => setUser(null)).finally(() => setCargando(false));
    const expirada = () => setUser(null);
    window.addEventListener('auth:expirada', expirada);
    return () => window.removeEventListener('auth:expirada', expirada);
  }, []);

  const login = useCallback(async (correo, password) => {
    const r = await api.post('/auth/login', { correo, password });
    setUser(r.usuario);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, cargando, login, logout }}>{children}</AuthContext.Provider>;
}

import { useCallback, useEffect, useState } from 'react';
import { setOnUnauthorized, Weave } from '../services/api';
import { Storage } from '../utils/storage';
import { AuthContext } from './context';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() =>
    Weave.isLoggedIn() ? Weave.user() : null
  );

  const syncUser = useCallback(() => {
    setUser(Weave.isLoggedIn() ? Weave.user() : null);
  }, []);

  const logout = useCallback(() => {
    Weave.logout();
    setUser(null);
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      setUser(null);
    });
    return () => setOnUnauthorized(null);
  }, []);

  const login = useCallback(async (email, password) => {
    Weave.logout();
    const u = await Weave.login(email, password);
    Storage.setSession(u);
    setUser(u);
    return u;
  }, []);

  const signup = useCallback(async (name, email, password) => {
    Weave.logout();
    await Weave.signup(name, email, password);
    Weave.logout();
    setUser(null);
  }, []);

  const googleLogin = useCallback(async (accessToken) => {
    const u = await Weave.googleAuth(accessToken);
    setUser(u);
    return u;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user && Weave.isLoggedIn(),
        login,
        signup,
        googleLogin,
        logout,
        syncUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

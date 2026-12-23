import { createContext, useContext, useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [partner, setPartner] = useState(null);
  const [staff, setStaff] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [inmyStaff, setInmyStaff] = useState(null);
  const [inmyManager, setInmyManager] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const pToken = getToken('partner');
        const aToken = getToken('admin');
        const sToken = getToken('inmy_staff');
        const mToken = getToken('inmy_manager');

        const tasks = [];
        if (pToken) {
          tasks.push(
            apiRequest('/auth/partner/me', { role: 'partner' })
              .then((res) => {
                if (!cancelled) {
                  setPartner(res.partner);
                  setStaff(res.staff || null);
                }
              })
              .catch(() => setToken('partner', null))
          );
        }
        if (aToken) {
          tasks.push(
            apiRequest('/auth/admin/me', { role: 'admin' })
              .then((res) => !cancelled && setAdmin(res.admin))
              .catch(() => setToken('admin', null))
          );
        }
        if (sToken) {
          tasks.push(
            apiRequest('/auth/inmy-staff/me', { role: 'inmy_staff' })
              .then((res) => !cancelled && setInmyStaff(res.inmyStaff))
              .catch(() => setToken('inmy_staff', null))
          );
        }
        if (mToken) {
          tasks.push(
            apiRequest('/auth/inmy-manager/me', { role: 'inmy_manager' })
              .then((res) => !cancelled && setInmyManager(res.inmyManager))
              .catch(() => setToken('inmy_manager', null))
          );
        }
        await Promise.all(tasks);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  async function loginPartner(username, password) {
    const data = await apiRequest('/auth/partner/login', {
      method: 'POST',
      body: { username, password },
      role: 'partner',
    });
    setToken('partner', data.token);
    setPartner(data.partner);
    setStaff(null);
    return data.partner;
  }

  async function loginStaff(partnerUsername, username, password) {
    const data = await apiRequest('/auth/staff/login', {
      method: 'POST',
      body: { partnerUsername, username, password },
      role: 'partner',
    });
    setToken('partner', data.token);
    setPartner(data.partner);
    setStaff(data.staff);
    return data.partner;
  }

  async function loginAdmin(identifier, password) {
    const data = await apiRequest('/auth/admin/login', {
      method: 'POST',
      body: { identifier, password },
      role: 'admin',
    });
    setToken('admin', data.token);
    setAdmin(data.admin);
    return data.admin;
  }

  function logoutPartner() {
    setToken('partner', null);
    setPartner(null);
    setStaff(null);
  }

  function logoutAdmin() {
    setToken('admin', null);
    setAdmin(null);
  }

  async function loginInmyStaff(identifier, password) {
    const data = await apiRequest('/auth/inmy-staff/login', {
      method: 'POST',
      body: { identifier, password },
      role: 'inmy_staff',
    });
    setToken('inmy_staff', data.token);
    setInmyStaff(data.inmyStaff);
    return data.inmyStaff;
  }

  function logoutInmyStaff() {
    setToken('inmy_staff', null);
    setInmyStaff(null);
  }

  async function loginInmyManager(identifier, password) {
    const data = await apiRequest('/auth/inmy-manager/login', {
      method: 'POST',
      body: { identifier, password },
      role: 'inmy_manager',
    });
    setToken('inmy_manager', data.token);
    setInmyManager(data.inmyManager);
    return data.inmyManager;
  }

  function logoutInmyManager() {
    setToken('inmy_manager', null);
    setInmyManager(null);
  }

  return (
    <AuthContext.Provider
      value={{
        partner,
        setPartner,
        staff,
        admin,
        setAdmin,
        inmyStaff,
        setInmyStaff,
        inmyManager,
        setInmyManager,
        loading,
        loginPartner,
        loginStaff,
        loginAdmin,
        loginInmyStaff,
        loginInmyManager,
        logoutPartner,
        logoutAdmin,
        logoutInmyStaff,
        logoutInmyManager,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

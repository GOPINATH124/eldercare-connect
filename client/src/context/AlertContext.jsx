import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

const AlertContext = createContext(null);

export function AlertProvider({ children }) {
  const { user, token } = useAuth();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket;

  const [alerts, setAlerts] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [approvalBanner, setApprovalBanner] = useState(null);

  const fetchOpenAlerts = useCallback(async () => {
    if (!token || !user) {
      setAlerts([]);
      return;
    }
    try {
      const res = await apiRequest('/alerts?status=open');
      setAlerts(res.data.alerts || []);
    } catch {
      // Keep existing alerts if background fetch fails
    }
  }, [token, user]);

  useEffect(() => {
    fetchOpenAlerts();
  }, [fetchOpenAlerts]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewAlert = (incoming) => {
      setAlerts((prev) => {
        if (prev.some((a) => a._id === incoming._id)) return prev;
        return [incoming, ...prev];
      });
      // Notify TodayDoses & PillGrid to refresh
      setRefreshKey((k) => k + 1);
    };

    const handleUpdatedAlert = (updated) => {
      setAlerts((prev) => {
        if (updated.status === 'resolved') {
          return prev.filter((a) => a._id !== updated._id);
        }
        return prev.map((a) => (a._id === updated._id ? { ...a, ...updated } : a));
      });
    };

    const handleNewApproval = (approval) => {
      setApprovalBanner({
        id: approval._id,
        elderId: approval.elder,
      });
    };

    const handleUpdatedApproval = () => {
      setApprovalBanner(null);
    };

    socket.on('alert:new', handleNewAlert);
    socket.on('alert:updated', handleUpdatedAlert);
    socket.on('approval:new', handleNewApproval);
    socket.on('approval:updated', handleUpdatedApproval);

    return () => {
      socket.off('alert:new', handleNewAlert);
      socket.off('alert:updated', handleUpdatedAlert);
      socket.off('approval:new', handleNewApproval);
      socket.off('approval:updated', handleUpdatedApproval);
    };
  }, [socket]);

  const acknowledgeAlert = async (alertId) => {
    const res = await apiRequest(`/alerts/${alertId}/acknowledge`, {
      method: 'PUT',
    });
    const updated = res.data.alert;
    setAlerts((prev) =>
      prev.map((a) => (a._id === alertId ? { ...a, ...updated } : a))
    );
  };

  const resolveAlert = async (alertId) => {
    await apiRequest(`/alerts/${alertId}/resolve`, {
      method: 'PUT',
    });
    setAlerts((prev) => prev.filter((a) => a._id !== alertId));
  };

  return (
    <AlertContext.Provider
      value={{
        alerts,
        acknowledgeAlert,
        resolveAlert,
        refreshKey,
        fetchOpenAlerts,
        approvalBanner,
        dismissApprovalBanner: () => setApprovalBanner(null),
      }}
    >
      {children}
    </AlertContext.Provider>
  );
}

export function useAlerts() {
  return useContext(AlertContext);
}

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { Button } from '../../components/ui/Button';
import styles from '../Dashboard.module.css';

export function AdminOverview() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/admin/stats');
      setStats(res.data);
    } catch (err) {
      setError(err.message || 'Could not load overview statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) {
    return <p>Loading platform overview...</p>;
  }

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadStats}>
          Try again
        </Button>
      </div>
    );
  }

  const columns = [
    { key: 'metric', label: 'Metric' },
    { key: 'value', label: 'Value' },
  ];

  const usersByRole = stats?.usersByRole || {};
  const rows = [
    { id: 'family', metric: 'Family members', value: usersByRole.family ?? 0 },
    { id: 'caregivers', metric: 'Caregivers', value: usersByRole.caregiver ?? 0 },
    { id: 'doctors', metric: 'Doctors', value: usersByRole.doctor ?? 0 },
    { id: 'admins', metric: 'Admins', value: usersByRole.admin ?? 0 },
    { id: 'elders', metric: 'Total elders', value: stats?.totalElders ?? 0 },
    {
      id: 'adherence',
      metric: '30-day medicine adherence',
      value: `${stats?.adherence?.percentage ?? 0}%`,
    },
    { id: 'openAlerts', metric: 'Open alerts', value: stats?.openAlerts ?? 0 },
  ];

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>Overview</h1>
      <LedgerTable columns={columns} rows={rows} />
    </div>
  );
}

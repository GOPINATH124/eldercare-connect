import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../api/client';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { Button } from '../../components/ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../Dashboard.module.css';

export function AdminOverview() {
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [lowAdherence, setLowAdherence] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, adherenceRes] = await Promise.all([
        apiRequest('/admin/stats'),
        apiRequest('/admin/stats/adherence-by-elder'),
      ]);
      setStats(statsRes.data);
      setLowAdherence(adherenceRes.data.elders || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || 'Could not load overview statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  if (loading) return <p>Loading platform overview...</p>;

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadStats}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const usersByRole = stats?.usersByRole || {};
  const overviewRows = [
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
    {
      id: 'tasksRate',
      metric: '30-day task completion rate',
      value: `${stats?.tasksCompletionRate ?? 0}%`,
    },
  ];

  const weeklyAlertsData = (stats?.alertsPerWeek || []).map((w) => ({
    week: new Date(w.weekStart).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    }),
    low: w.bySeverity?.low || 0,
    medium: w.bySeverity?.medium || 0,
    high: w.bySeverity?.high || 0,
    total: w.total || 0,
  }));

  const alertsByTypeData = Object.entries(stats?.alertsByType || {}).map(
    ([type, count]) => ({
      type: type.replace('_', ' '),
      count,
    })
  );

  const apptData = Object.entries(stats?.appointmentsByStatus || {}).map(
    ([status, count]) => ({
      status,
      count,
    })
  );

  const hasChartData =
    weeklyAlertsData.length > 0 ||
    alertsByTypeData.some((a) => a.count > 0) ||
    apptData.some((a) => a.count > 0);

  return (
    <div className={styles.page}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        <h1 className={styles.pageTitle}>Overview</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {lastUpdated && (
            <span style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
              {t('lastUpdatedWord')}{' '}
              {lastUpdated.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
          <Button variant="secondary" onClick={loadStats}>
            {t('refreshBtn')}
          </Button>
        </div>
      </div>

      <LedgerTable
        columns={[
          { key: 'metric', label: 'Metric' },
          { key: 'value', label: 'Value' },
        ]}
        rows={overviewRows}
      />

      {!hasChartData ? (
        <div className={styles.emptyBox}>
          <p>{t('noAnalyticsData')}</p>
        </div>
      ) : (
        <>
          {/* 1. Alerts per week (stacked by severity) */}
          <section className={styles.emptyBox}>
            <h2 style={{ fontSize: 'var(--text-lg)' }}>Alerts per week (by severity)</h2>
            {weeklyAlertsData.length === 0 ? (
              <p>{t('noAnalyticsData')}</p>
            ) : (
              <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                <div style={{ height: '240px' }} aria-label="Alerts per week stacked bar chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeklyAlertsData}>
                      <CartesianGrid stroke="#C9D6D4" strokeDasharray="3 3" />
                      <XAxis dataKey="week" stroke="#14282B" fontSize={13} />
                      <YAxis stroke="#14282B" fontSize={13} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="low" stackId="sev" fill="#2B6CA3" name="Low" isAnimationActive={false} />
                      <Bar dataKey="medium" stackId="sev" fill="#D4A12A" name="Medium" isAnimationActive={false} />
                      <Bar dataKey="high" stackId="sev" fill="#B3202A" name="High" isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <LedgerTable
                  columns={[
                    { key: 'week', label: 'Week' },
                    { key: 'low', label: 'Low' },
                    { key: 'medium', label: 'Medium' },
                    { key: 'high', label: 'High' },
                  ]}
                  rows={weeklyAlertsData.map((w, i) => ({ id: i, ...w }))}
                />
              </div>
            )}
          </section>

          {/* 2. Alerts by type (horizontal bar chart) */}
          <section className={styles.emptyBox}>
            <h2 style={{ fontSize: 'var(--text-lg)' }}>Alerts by type</h2>
            <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
              <div style={{ height: '220px' }} aria-label="Alerts by type horizontal bar chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={alertsByTypeData} layout="vertical" margin={{ left: 24 }}>
                    <CartesianGrid stroke="#C9D6D4" strokeDasharray="3 3" />
                    <XAxis type="number" stroke="#14282B" fontSize={13} allowDecimals={false} />
                    <YAxis type="category" dataKey="type" stroke="#14282B" fontSize={13} width={100} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0B4F55" name="Count" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <LedgerTable
                columns={[
                  { key: 'type', label: 'Type' },
                  { key: 'count', label: 'Count' },
                ]}
                rows={alertsByTypeData.map((a, i) => ({ id: i, ...a }))}
              />
            </div>
          </section>

          {/* 3. Appointments by status */}
          <section className={styles.emptyBox}>
            <h2 style={{ fontSize: 'var(--text-lg)' }}>Appointments by status</h2>
            <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
              <div style={{ height: '220px' }} aria-label="Appointments by status bar chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={apptData}>
                    <CartesianGrid stroke="#C9D6D4" strokeDasharray="3 3" />
                    <XAxis dataKey="status" stroke="#14282B" fontSize={13} />
                    <YAxis stroke="#14282B" fontSize={13} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2B6CA3" name="Appointments" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <LedgerTable
                columns={[
                  { key: 'status', label: 'Status' },
                  { key: 'count', label: 'Count' },
                ]}
                rows={apptData.map((a, i) => ({ id: i, ...a }))}
              />
            </div>
          </section>
        </>
      )}

      {/* Lowest adherence */}
      <section className={styles.emptyBox}>
        <h2 style={{ fontSize: 'var(--text-lg)' }}>{t('lowestAdherenceTitle')}</h2>
        {lowAdherence.length === 0 ? (
          <p>{t('noAnalyticsData')}</p>
        ) : (
          <div style={{ width: '100%' }}>
            <LedgerTable
              columns={[
                { key: 'name', label: 'Elder' },
                { key: 'percentage', label: 'Adherence' },
                { key: 'missed', label: 'Missed' },
              ]}
              rows={lowAdherence.map((item) => ({
                id: item.elderId,
                name: (
                  <Link
                    to={`/family/elders/${item.elderId}`}
                    style={{ color: 'var(--river)', fontWeight: 600 }}
                  >
                    {item.elderName}
                  </Link>
                ),
                percentage: `${item.percentage}%`,
                missed: item.missed,
              }))}
            />
          </div>
        )}
      </section>
    </div>
  );
}

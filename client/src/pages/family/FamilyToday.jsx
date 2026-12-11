import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { AlertBanner } from '../../components/ui/AlertBanner';
import { DaySheet } from '../../components/ui/DaySheet';
import { Button } from '../../components/ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../Dashboard.module.css';

export function FamilyToday() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [elders, setElders] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [logSummary, setLogSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const today = new Date();
  const todayStr = today.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [eldersRes, alertsRes] = await Promise.all([
        apiRequest('/elders'),
        apiRequest('/alerts?status=open'),
      ]);

      const elderList = eldersRes.data.elders || [];
      setElders(elderList);
      setAlerts(alertsRes.data.alerts || []);

      // Fetch today's medicine logs for each elder
      const entries = await Promise.all(
        elderList.map(async (elder) => {
          const logsRes = await apiRequest(
            `/elders/${elder._id}/logs?date=${todayStr}`
          );
          const logs = logsRes.data.logs || [];
          const taken = logs.filter((l) => l.status === 'taken').length;
          return [elder._id, { total: logs.length, taken }];
        })
      );

      setLogSummary(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message || 'Could not load today’s care sheet.');
    } finally {
      setLoading(false);
    }
  }, [todayStr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <p>Loading today’s care sheet...</p>;
  }

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadData}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>Today</h1>

      {alerts.length > 0 && (
        <div className={styles.alertStack}>
          {alerts.map((alert) => {
            const isUrgent =
              alert.type === 'missed_dose' || alert.type === 'inactivity';
            return (
              <AlertBanner
                key={alert._id}
                severity={isUrgent ? 'high' : 'medium'}
                title={
                  isUrgent
                    ? `▲ ${alert.type.replace('_', ' ')}`
                    : `● ${alert.type.replace('_', ' ')}`
                }
                message={alert.message}
              />
            );
          })}
        </div>
      )}

      {elders.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>No elders yet. Add the first elder to start tracking their day.</p>
          <Button
            variant="primary"
            onClick={() => navigate('/family/elders/new')}
          >
            Add elder
          </Button>
        </div>
      ) : (
        <div className={styles.sheetStack}>
          {elders.map((elder) => {
            const summary = logSummary[elder._id] || { total: 0, taken: 0 };
            const doseText =
              summary.total === 0
                ? 'No medicines added yet'
                : `${summary.taken} of ${summary.total} doses taken today`;

            return (
              <DaySheet
                key={elder._id}
                dateNumeral={dateNumeral}
                weekday={weekday}
                meta={`Age ${elder.age}`}
              >
                <p className={styles.elderLine}>{elder.name}</p>
                <p className={styles.elderSub}>{doseText}</p>
              </DaySheet>
            );
          })}
        </div>
      )}
    </div>
  );
}

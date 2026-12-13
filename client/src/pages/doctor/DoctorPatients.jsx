import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../../components/ui/DaySheet';
import { PillGrid } from '../../components/ui/PillGrid';
import { Button } from '../../components/ui/Button';
import { DailySummary } from '../../components/summary/DailySummary';
import { AskRecords } from '../../components/records/AskRecords';
import { AdherenceReport } from '../../components/reports/AdherenceReport';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../Dashboard.module.css';

function getDayPart(isoDate) {
  const hourStr = new Date(isoDate).toLocaleString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  });
  const hour = Number(hourStr);
  if (hour >= 5 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 15) return 'noon';
  if (hour >= 16 && hour <= 19) return 'evening';
  return 'night';
}

function buildWeekGrid(logs, language) {
  const days = [];
  const slotMap = {};

  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const label = d.toLocaleDateString(
      language === 'ta' ? 'ta-IN' : 'en-IN',
      { weekday: 'short', day: 'numeric' }
    );
    slotMap[key] = {
      day: label,
      slots: { morning: 'pending', noon: 'pending', evening: 'pending', night: 'pending' },
    };
    days.push(key);
  }

  const priority = { missed: 3, pending: 2, taken: 1 };
  logs.forEach((log) => {
    const dayKey = new Date(log.scheduledTime).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    const part = getDayPart(log.scheduledTime);
    if (!slotMap[dayKey]) return;

    const current = slotMap[dayKey].slots[part];
    if ((priority[log.status] || 0) >= (priority[current] || 0)) {
      slotMap[dayKey].slots[part] = log.status;
    }
  });

  return days.map((k) => slotMap[k]);
}

export function DoctorPatients() {
  const { language, t } = useLanguage();
  const [patients, setPatients] = useState([]);
  const [details, setDetails] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/elders');
      const list = res.data.elders || [];
      setPatients(list);

      const toStr = new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Kolkata',
      });
      const fromStr = new Date(
        Date.now() - 6 * 24 * 60 * 60 * 1000
      ).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

      const entries = await Promise.all(
        list.map(async (elder) => {
          const [logsRes, latestRes] = await Promise.all([
            apiRequest(`/elders/${elder._id}/logs?from=${fromStr}&to=${toStr}`),
            apiRequest(`/elders/${elder._id}/vitals/latest`),
          ]);
          return [
            elder._id,
            {
              logs: logsRes.data.logs || [],
              latest: latestRes.data.latest || {},
            },
          ];
        })
      );

      setDetails(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message || 'Could not load patients.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  if (loading) return <p>Loading patients...</p>;

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadPatients}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>{t('patientsTitle')}</h1>

      {patients.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>{t('emptyPatients')}</p>
        </div>
      ) : (
        <div className={styles.sheetStack}>
          {patients.map((elder) => {
            const info = details[elder._id] || { logs: [], latest: {} };
            const weekData = buildWeekGrid(info.logs, language);
            const bp = info.latest.bp;
            const sugar = info.latest.sugar;

            return (
              <DaySheet
                key={elder._id}
                dateNumeral={dateNumeral}
                weekday={weekday}
                meta={`${t('ageLabel')} ${elder.age}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span className={styles.elderLine}>{elder.name}</span>
                  <Link
                    to={`/doctor/elders/${elder._id}`}
                    style={{ color: 'var(--river)', fontWeight: 600 }}
                  >
                    {t('openLink')}
                  </Link>
                </div>

                <p className={styles.elderSub} style={{ marginBottom: '12px' }}>
                  {bp ? `${t('vitalBp')}: ${bp.value}/${bp.value2} ${bp.unit}` : `${t('vitalBp')}: —`}
                  {' • '}
                  {sugar ? `${t('vitalSugar')}: ${sugar.value} ${sugar.unit}` : `${t('vitalSugar')}: —`}
                </p>

                <PillGrid data={weekData} language={language} />

                <div style={{ marginTop: '16px' }}>
                  <DailySummary elderId={elder._id} />
                </div>

                <div style={{ marginTop: '16px' }}>
                  <AskRecords elderId={elder._id} hasReadyDocs />
                </div>

                <div style={{ marginTop: '16px' }}>
                  <AdherenceReport elderId={elder._id} />
                </div>
              </DaySheet>
            );
          })}
        </div>
      )}
    </div>
  );
}

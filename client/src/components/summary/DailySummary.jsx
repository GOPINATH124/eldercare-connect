import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../ui/DaySheet';
import { Button } from '../ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import styles from './DailySummary.module.css';

export function DailySummary({ elderId }) {
  const { language, t } = useLanguage();
  const [days, setDays] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(
        `/elders/${elderId}/summary?days=${days}&language=${language}`
      );
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Could not load daily summary.');
    } finally {
      setLoading(false);
    }
  }, [elderId, days, language]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const ranges = [
    { value: 1, label: t('rangeToday') },
    { value: 3, label: t('range3Days') },
    { value: 7, label: t('range7Days') },
  ];

  const stats = data?.stats;
  const vitalEntries = stats?.latestVitals
    ? Object.entries(stats.latestVitals)
    : [];

  return (
    <DaySheet
      dateNumeral={dateNumeral}
      weekday={weekday}
      meta={t('summaryTitle')}
    >
      <div className={styles.controls}>
        <div className={styles.rangeGroup} role="group" aria-label="Summary range">
          {ranges.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`${styles.rangeBtn} ${days === r.value ? styles.rangeActive : ''}`}
              onClick={() => setDays(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {data?.generatedAt && (
            <span style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
              {t('generatedAtWord')}{' '}
              {new Date(data.generatedAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
          <Button variant="secondary" onClick={loadSummary} disabled={loading}>
            {t('refreshBtn')}
          </Button>
        </div>
      </div>

      {loading && <p>{t('preparingSummary')}</p>}

      {error && (
        <div className={styles.errorBox} role="alert" aria-live="polite">
          <p style={{ color: 'var(--kumkum)', fontWeight: 600 }}>{error}</p>
          <Button variant="secondary" onClick={loadSummary}>
            {t('tryAgainBtn')}
          </Button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {stats && (
            <div className={styles.statsBox}>
              <ul className={styles.statsList}>
                <li>
                  Medicine adherence:{' '}
                  {stats.adherencePercentage !== null
                    ? `${stats.adherencePercentage}%`
                    : 'No doses scheduled'}{' '}
                  ({stats.takenDoses} of {stats.totalDoses} taken)
                </li>
                <li>
                  Missed doses: {stats.missedDoses}
                  {stats.missedMedicines?.length > 0
                    ? ` (${stats.missedMedicines.join(', ')})`
                    : ''}
                </li>
                <li>
                  Tasks: {stats.tasksDone} done, {stats.tasksPending} pending
                </li>
                <li>Open alerts: {stats.openAlertsCount}</li>
                <li>
                  Latest vitals:{' '}
                  {vitalEntries.length > 0
                    ? vitalEntries.map(([k, v]) => `${k}: ${v}`).join(', ')
                    : 'None recorded'}
                </li>
              </ul>
              <p style={{ fontSize: '13px', color: 'var(--ink-soft)' }}>
                {t('numbersFromRecords')}
              </p>
            </div>
          )}

          <p className={styles.summaryText}>{data.summary}</p>

          <h3 className={styles.concernsTitle}>{t('thingsToCheck')}</h3>
          {data.concerns && data.concerns.length > 0 ? (
            <ul className={styles.statsList}>
              {data.concerns.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          ) : (
            <p style={{ color: 'var(--ink-soft)' }}>{t('noConcernsFound')}</p>
          )}

          <p className={styles.metaNote}>
            {data.source === 'ai' ? t('sourceAi') : t('sourceRules')}
          </p>
          <p className={styles.disclaimer}>{data.disclaimer}</p>
        </>
      )}
    </DaySheet>
  );
}

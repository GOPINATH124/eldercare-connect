import { useCallback, useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { LedgerTable } from '../ui/LedgerTable';
import { useLanguage } from '../../context/LanguageContext';
import styles from './VitalsChart.module.css';

const UNITS = {
  bp: 'mmHg',
  sugar: 'mg/dL',
  pulse: 'bpm',
  weight: 'kg',
  temperature: 'C',
};

export function VitalsChart({ elderId, refreshTrigger, canDelete, onRequestDelete }) {
  const { t } = useLanguage();
  const [type, setType] = useState('bp');
  const [days, setDays] = useState(30);
  const [vitals, setVitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadVitals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const toStr = new Date().toLocaleDateString('en-CA', {
        timeZone: 'Asia/Kolkata',
      });
      const fromStr = new Date(
        Date.now() - (days - 1) * 24 * 60 * 60 * 1000
      ).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

      const res = await apiRequest(
        `/elders/${elderId}/vitals?type=${type}&from=${fromStr}&to=${toStr}`
      );
      setVitals(res.data.vitals || []);
    } catch (err) {
      setError(err.message || 'Could not load vitals.');
    } finally {
      setLoading(false);
    }
  }, [elderId, type, days]);

  useEffect(() => {
    loadVitals();
  }, [loadVitals, refreshTrigger]);

  const unit = UNITS[type];
  const chartData = vitals.map((v) => ({
    id: v._id,
    dateLabel: new Date(v.recordedAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
    }),
    fullDate: new Date(v.recordedAt).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    value: v.value,
    value2: v.value2,
    notes: v.notes || '—',
  }));

  return (
    <div className={styles.wrap}>
      <div className={styles.controls}>
        <label htmlFor="chart-type" style={{ fontWeight: 600 }}>
          {t('vitalTypeLabel')}:
        </label>
        <select
          id="chart-type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={styles.select}
        >
          <option value="bp">{t('vitalBp')}</option>
          <option value="sugar">{t('vitalSugar')}</option>
          <option value="pulse">{t('vitalPulse')}</option>
          <option value="weight">{t('vitalWeight')}</option>
          <option value="temperature">{t('vitalTemp')}</option>
        </select>

        <select
          aria-label="Date range"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className={styles.select}
        >
          <option value={7}>{t('range7')}</option>
          <option value={30}>{t('range30')}</option>
          <option value={90}>{t('range90')}</option>
        </select>
      </div>

      {loading && <p>Loading readings...</p>}

      {error && (
        <div className={styles.errorBox} role="alert">
          <span>{error}</span>
          <Button variant="secondary" onClick={loadVitals}>
            {t('tryAgainBtn')}
          </Button>
        </div>
      )}

      {!loading && !error && chartData.length === 0 && (
        <p>{t('emptyVitals')}</p>
      )}

      {!loading && !error && chartData.length > 0 && (
        <>
          <div className={styles.chartBox} aria-label={`${type} trend chart`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid stroke="#C9D6D4" strokeDasharray="3 3" />
                <XAxis dataKey="dateLabel" stroke="#14282B" fontSize={13} />
                <YAxis
                  stroke="#14282B"
                  fontSize={13}
                  unit={` ${unit}`}
                  width={74}
                />
                <Tooltip
                  formatter={(val, name) => [`${val} ${unit}`, name]}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullDate || ''
                  }
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={type === 'bp' ? t('bpUpperLabel') : t('valueLabel')}
                  stroke="#0B4F55"
                  strokeWidth={1.5}
                  dot={{ r: 3, fill: '#0B4F55' }}
                  isAnimationActive={false}
                />
                {type === 'bp' && (
                  <Line
                    type="monotone"
                    dataKey="value2"
                    name={t('bpLowerLabel')}
                    stroke="#2B6CA3"
                    strokeWidth={1.5}
                    dot={{ r: 3, fill: '#2B6CA3' }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {type === 'bp' && (
            <div className={styles.legend}>
              <span className={styles.legendItem}>
                <span className={styles.swatch} style={{ backgroundColor: '#0B4F55' }} />
                {t('bpUpperLabel')} ({unit})
              </span>
              <span className={styles.legendItem}>
                <span className={styles.swatch} style={{ backgroundColor: '#2B6CA3' }} />
                {t('bpLowerLabel')} ({unit})
              </span>
            </div>
          )}

          <p className={styles.disclaimer}>{t('vitalDisclaimer')}</p>

          <LedgerTable
            columns={[
              { key: 'date', label: t('recordedAtLabel') },
              { key: 'reading', label: `${t('valueLabel')} (${unit})` },
              { key: 'notes', label: t('taskNotesLabel') },
              ...(canDelete ? [{ key: 'action', label: '' }] : []),
            ]}
            rows={chartData.map((row) => ({
              id: row.id,
              date: row.fullDate,
              reading:
                type === 'bp'
                  ? `${row.value}/${row.value2} ${unit}`
                  : `${row.value} ${unit}`,
              notes: row.notes,
              action: canDelete ? (
                <button
                  type="button"
                  className={styles.inlineBtn}
                  onClick={() => onRequestDelete(row)}
                >
                  {t('removeItemBtn')}
                </button>
              ) : null,
            }))}
          />
        </>
      )}
    </div>
  );
}

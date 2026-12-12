import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { DoseMark } from '../ui/DoseMark';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAlerts } from '../../context/AlertContext';
import { formatTimeChip } from './MedicineForm';
import styles from './TodayDoses.module.css';

function getDayPartKey(hhmm) {
  const hour = Number(String(hhmm).split(':')[0]);
  if (hour >= 5 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 15) return 'noon';
  if (hour >= 16 && hour <= 19) return 'evening';
  return 'night';
}

function getTodayKolkataDateStr() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

function getNowKolkataMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

export function TodayDoses({ elderId, onDoseMarked }) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const alertCtx = useAlerts();
  const refreshKey = alertCtx?.refreshKey || 0;

  const [doses, setDoses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingLogId, setSavingLogId] = useState(null);
  const [actionError, setActionError] = useState('');

  const canMarkTaken =
    user && ['family', 'caregiver', 'admin'].includes(user.role);

  const loadDoses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const todayStr = getTodayKolkataDateStr();
      const todayStart = new Date(`${todayStr}T00:00:00+05:30`);
      const todayEnd = new Date(`${todayStr}T23:59:59+05:30`);

      const [medsRes, logsRes] = await Promise.all([
        apiRequest(`/elders/${elderId}/medicines?active=true`),
        apiRequest(`/elders/${elderId}/logs?date=${todayStr}`),
      ]);

      const activeMeds = (medsRes.data.medicines || []).filter((med) => {
        const start = new Date(med.startDate);
        const end = med.endDate ? new Date(med.endDate) : null;
        return start <= todayEnd && (!end || end >= todayStart);
      });

      const logs = logsRes.data.logs || [];
      const logByKey = {};
      logs.forEach((log) => {
        const medId = log.medicine?._id || log.medicine;
        const hhmm = new Date(log.scheduledTime).toLocaleTimeString('en-GB', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
        logByKey[`${medId}_${hhmm}`] = log;
      });

      const nowMinutes = getNowKolkataMinutes();
      const combined = [];

      activeMeds.forEach((med) => {
        (med.times || []).forEach((timeStr) => {
          const matchedLog = logByKey[`${med._id}_${timeStr}`];
          const [h, m] = timeStr.split(':').map(Number);
          const slotMinutes = h * 60 + m;

          let status = 'upcoming';
          if (matchedLog) {
            status = matchedLog.status;
          } else if (slotMinutes >= nowMinutes && slotMinutes - nowMinutes <= 30) {
            status = 'due_soon';
          }

          combined.push({
            key: `${med._id}_${timeStr}`,
            time: timeStr,
            part: getDayPartKey(timeStr),
            medicineName: med.name,
            dosage: med.dosage,
            status,
            log: matchedLog || null,
          });
        });
      });

      combined.sort((a, b) => a.time.localeCompare(b.time));
      setDoses(combined);
    } catch (err) {
      setError(err.message || 'Could not load today’s doses.');
    } finally {
      setLoading(false);
    }
  }, [elderId]);

  useEffect(() => {
    loadDoses();
  }, [loadDoses, refreshKey]);

  const handleMarkTaken = async (logId) => {
    setActionError('');
    setSavingLogId(logId);
    try {
      await apiRequest(`/logs/${logId}/taken`, { method: 'PUT' });
      await loadDoses();
      if (onDoseMarked) onDoseMarked();
    } catch (err) {
      setActionError(err.message || 'Could not mark dose as taken.');
    } finally {
      setSavingLogId(null);
    }
  };

  if (loading) return <p>Loading today’s doses...</p>;

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <span className={styles.errorText}>{error}</span>
        <Button variant="secondary" onClick={loadDoses}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  if (doses.length === 0) {
    return <p>{t('emptyTodayDoses')}</p>;
  }

  const takenCount = doses.filter((d) => d.status === 'taken').length;
  const groups = [
    { key: 'morning', label: t('partMorning') },
    { key: 'noon', label: t('partNoon') },
    { key: 'evening', label: t('partEvening') },
    { key: 'night', label: t('partNight') },
  ];

  return (
    <div className={styles.container}>
      <p className={styles.summaryLine}>
        {takenCount} of {doses.length} doses taken so far
      </p>

      {actionError && (
        <div className={styles.errorBox} role="alert" aria-live="polite">
          <span className={styles.errorText}>{actionError}</span>
        </div>
      )}

      {groups.map((grp) => {
        const items = doses.filter((d) => d.part === grp.key);
        if (items.length === 0) return null;

        return (
          <div key={grp.key} className={styles.group}>
            <div className={styles.groupTitle}>{grp.label}</div>
            <ul className={styles.list}>
              {items.map((dose) => {
                const markStatus =
                  dose.status === 'upcoming' ? 'pending' : dose.status;
                const statusWord =
                  dose.status === 'upcoming'
                    ? t('upcomingStatus')
                    : undefined;

                const takenTime = dose.log?.takenAt
                  ? new Date(dose.log.takenAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '';
                const takenBy = dose.log?.markedBy?.name || '';

                return (
                  <li key={dose.key} className={styles.item}>
                    <div className={styles.left}>
                      <DoseMark
                        status={markStatus}
                        language={language}
                        showLabel={!statusWord}
                      />
                      {statusWord && (
                        <span className={styles.meta}>{statusWord}</span>
                      )}
                      <div>
                        <div className={styles.medTitle}>
                          {formatTimeChip(dose.time)} — {dose.medicineName} (
                          {dose.dosage})
                        </div>
                        {dose.status === 'taken' && takenTime && (
                          <div className={styles.meta}>
                            {dose.log?.takenVia === 'voice'
                              ? `${t('takenByPhoneAt')} ${takenTime}`
                              : `${t('takenAtBy')} ${takenTime}${
                                  takenBy ? ` ${t('byWord')} ${takenBy}` : ''
                                }`}
                          </div>
                        )}
                      </div>
                    </div>

                    {dose.log &&
                      dose.status === 'pending' &&
                      canMarkTaken && (
                        <Button
                          variant="primary"
                          disabled={savingLogId === dose.log._id}
                          onClick={() => handleMarkTaken(dose.log._id)}
                        >
                          {savingLogId === dose.log._id
                            ? t('markingBtn')
                            : t('markTakenBtn')}
                        </Button>
                      )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

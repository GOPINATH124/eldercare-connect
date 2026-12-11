import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../../components/ui/DaySheet';
import { PillGrid } from '../../components/ui/PillGrid';
import { DoseMark } from '../../components/ui/DoseMark';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './ElderPages.module.css';

// Map scheduledTime hour (Asia/Kolkata) to PillGrid part of day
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

// Build 7-day grid data from medicine logs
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

export function ElderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { language, t } = useLanguage();

  const [elder, setElder] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // People lookup states
  const [cgEmail, setCgEmail] = useState('');
  const [cgMatch, setCgMatch] = useState(null);
  const [cgError, setCgError] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docMatch, setDocMatch] = useState(null);
  const [docError, setDocError] = useState('');

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const canManage = user && (user.role === 'family' || user.role === 'admin');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const today = new Date();
      const sixDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
      const toStr = today.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const fromStr = sixDaysAgo.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

      const [elderRes, logsRes] = await Promise.all([
        apiRequest(`/elders/${id}`),
        apiRequest(`/elders/${id}/logs?from=${fromStr}&to=${toStr}`),
      ]);

      setElder(elderRes.data.elder);
      setLogs(logsRes.data.logs || []);
    } catch (err) {
      setError(err.message || 'Could not load elder profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLookup = async (role) => {
    const email = role === 'caregiver' ? cgEmail.trim() : docEmail.trim();
    if (role === 'caregiver') {
      setCgError('');
      setCgMatch(null);
    } else {
      setDocError('');
      setDocMatch(null);
    }

    if (!email) return;

    try {
      const res = await apiRequest(
        `/users/lookup?email=${encodeURIComponent(email)}&role=${role}`
      );
      if (role === 'caregiver') setCgMatch(res.data.user);
      else setDocMatch(res.data.user);
    } catch {
      if (role === 'caregiver') setCgError(t('noCaregiverMatch'));
      else setDocError(t('noDoctorMatch'));
    }
  };

  const handleAssign = async (role) => {
    try {
      if (role === 'caregiver' && cgMatch) {
        await apiRequest(`/elders/${id}/assign-caregiver`, {
          method: 'PUT',
          body: JSON.stringify({ caregiverId: cgMatch.id }),
        });
        setCgEmail('');
        setCgMatch(null);
      } else if (role === 'doctor' && docMatch) {
        await apiRequest(`/elders/${id}/assign-doctor`, {
          method: 'PUT',
          body: JSON.stringify({ doctorId: docMatch.id }),
        });
        setDocEmail('');
        setDocMatch(null);
      }
      await loadData();
    } catch (err) {
      if (role === 'caregiver') setCgError(err.message);
      else setDocError(err.message);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/elders/${id}`, { method: 'DELETE' });
      navigate('/family/elders', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not delete elder.');
      setShowDeleteDialog(false);
      setDeleting(false);
    }
  };

  if (loading) return <p>Loading elder profile...</p>;

  if (error) {
    return (
      <div className={styles.errorBox} role="alert" aria-live="polite">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadData}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const weekData = buildWeekGrid(logs, language);

  return (
    <div className={styles.page}>
      <DaySheet
        dateNumeral={dateNumeral}
        weekday={weekday}
        meta={`${t('ageLabel')} ${elder.age}`}
      >
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.pageTitle}>{elder.name}</h1>
            {elder.address && (
              <p style={{ color: 'var(--ink-soft)' }}>{elder.address}</p>
            )}
          </div>
          {canManage && (
            <div className={styles.row}>
              <Button
                variant="secondary"
                onClick={() => navigate(`/family/elders/${id}/edit`)}
              >
                {t('editBtn')}
              </Button>
              <Button
                variant="danger"
                onClick={() => setShowDeleteDialog(true)}
              >
                {t('deleteElderBtn')}
              </Button>
            </div>
          )}
        </div>
      </DaySheet>

      {/* People section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('peopleSection')}</h2>

        <p>
          <strong>{t('caregiversHeading')}:</strong>{' '}
          {elder.caregivers?.length > 0
            ? elder.caregivers.map((c) => c.name).join(', ')
            : t('noneAssigned')}
        </p>

        {canManage && (
          <div style={{ marginTop: '12px', marginBottom: '20px' }}>
            <div className={styles.row}>
              <div style={{ flex: 1, maxWidth: '360px' }}>
                <Field
                  id="find-caregiver"
                  label={t('caregiversHeading')}
                  type="email"
                  value={cgEmail}
                  onChange={(e) => setCgEmail(e.target.value)}
                  placeholder={t('findByEmailPlaceholder')}
                  errorText={cgError}
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => handleLookup('caregiver')}
              >
                {t('findBtn')}
              </Button>
            </div>
            {cgMatch && (
              <div className={styles.matchBox}>
                <span>
                  {cgMatch.name} ({cgMatch.role})
                </span>
                <Button
                  variant="primary"
                  onClick={() => handleAssign('caregiver')}
                >
                  {t('confirmAssignBtn')}
                </Button>
              </div>
            )}
          </div>
        )}

        <p>
          <strong>{t('doctorHeading')}:</strong>{' '}
          {elder.doctor ? elder.doctor.name : t('noneAssigned')}
        </p>

        {canManage && (
          <div style={{ marginTop: '12px' }}>
            <div className={styles.row}>
              <div style={{ flex: 1, maxWidth: '360px' }}>
                <Field
                  id="find-doctor"
                  label={t('doctorHeading')}
                  type="email"
                  value={docEmail}
                  onChange={(e) => setDocEmail(e.target.value)}
                  placeholder={t('findByEmailPlaceholder')}
                  errorText={docError}
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => handleLookup('doctor')}
              >
                {t('findBtn')}
              </Button>
            </div>
            {docMatch && (
              <div className={styles.matchBox}>
                <span>
                  {docMatch.name} ({docMatch.role})
                </span>
                <Button
                  variant="primary"
                  onClick={() => handleAssign('doctor')}
                >
                  {t('confirmAssignBtn')}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* This week PillGrid */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('thisWeekSection')}</h2>
        {logs.length === 0 ? (
          <p>{t('noLogsWeek')}</p>
        ) : (
          <>
            <PillGrid data={weekData} language={language} />
            <div className={styles.legend}>
              <span>{t('legendLabel')}</span>
              <DoseMark status="taken" language={language} showLabel />
              <DoseMark status="pending" language={language} showLabel />
              <DoseMark status="missed" language={language} showLabel />
            </div>
          </>
        )}
      </section>

      {/* Health section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('healthSection')}</h2>

        <p>
          <strong>{t('conditionsLabel')}:</strong>
        </p>
        {elder.conditions?.length > 0 ? (
          <ul className={styles.plainList}>
            {elder.conditions.map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        ) : (
          <p>{t('noConditions')}</p>
        )}

        <p style={{ marginTop: '16px' }}>
          <strong>{t('allergiesLabel')}:</strong>
        </p>
        {elder.allergies?.length > 0 ? (
          <ul className={styles.plainList}>
            {elder.allergies.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
        ) : (
          <p>{t('noAllergies')}</p>
        )}

        <p style={{ marginTop: '16px', marginBottom: '8px' }}>
          <strong>{t('contactsLabel')}:</strong>
        </p>
        {elder.emergencyContacts?.length > 0 ? (
          <LedgerTable
            columns={[
              { key: 'name', label: t('contactName') },
              { key: 'phone', label: t('contactPhone') },
              { key: 'relation', label: t('contactRelation') },
            ]}
            rows={elder.emergencyContacts.map((c, i) => ({
              id: i,
              name: c.name,
              phone: c.phone,
              relation: c.relation || '—',
            }))}
          />
        ) : (
          <p>{t('noContacts')}</p>
        )}
      </section>

      {/* Delete confirmation dialog */}
      {showDeleteDialog && (
        <div className={styles.dialogBackdrop}>
          <div
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
          >
            <h2 id="delete-dialog-title">{t('deleteConfirmTitle')}</h2>
            <p>
              {t('deleteConfirmBody')} <strong>{elder.name}</strong>?
            </p>
            <div className={styles.row}>
              <Button
                variant="danger"
                disabled={deleting}
                onClick={handleDelete}
              >
                {t('deleteConfirmBtn')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowDeleteDialog(false)}
              >
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { LedgerTable } from '../ui/LedgerTable';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSocket } from '../../context/SocketContext';
import styles from './AppointmentList.module.css';

function defaultFutureDateTime() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:00`;
}

export function AppointmentList({ elderId, assignedDoctor, mode = 'family' }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket;

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Family request form state
  const [showForm, setShowForm] = useState(false);
  const [dateTime, setDateTime] = useState(defaultFutureDateTime);
  const [reason, setReason] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [formServerError, setFormServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Doctor complete notes state
  const [completingAppt, setCompletingAppt] = useState(null);
  const [doctorNotes, setDoctorNotes] = useState('');
  const [actionError, setActionError] = useState('');

  const canRequest =
    mode === 'family' &&
    user &&
    (user.role === 'family' || user.role === 'admin');

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const endpoint =
        mode === 'doctor'
          ? '/appointments/my'
          : `/elders/${elderId}/appointments`;
      const res = await apiRequest(endpoint);
      setAppointments(res.data.appointments || []);
    } catch (err) {
      setError(err.message || 'Could not load appointments.');
    } finally {
      setLoading(false);
    }
  }, [elderId, mode]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleUpdate = () => {
      loadAppointments();
    };
    socket.on('appointment:updated', handleUpdate);
    return () => socket.off('appointment:updated', handleUpdate);
  }, [socket, loadAppointments]);

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setFormServerError('');

    const errs = {};
    if (!dateTime || new Date(dateTime) <= new Date()) {
      errs.dateTime = t('errFutureDate');
    }
    if (!reason.trim()) {
      errs.reason = t('errReasonRequired');
    }
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    try {
      await apiRequest(`/elders/${elderId}/appointments`, {
        method: 'POST',
        body: JSON.stringify({
          dateTime: new Date(dateTime).toISOString(),
          reason: reason.trim(),
        }),
      });
      setReason('');
      setShowForm(false);
      await loadAppointments();
    } catch (err) {
      setFormServerError(err.message || 'Could not request appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const runAction = async (url, body) => {
    setActionError('');
    try {
      await apiRequest(url, {
        method: 'PUT',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      setCompletingAppt(null);
      setDoctorNotes('');
      await loadAppointments();
    } catch (err) {
      setActionError(err.message || 'Could not update appointment.');
    }
  };

  if (loading) return <p>Loading appointments...</p>;

  if (error) {
    return (
      <div>
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadAppointments}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const columns = [
    { key: 'date', label: 'Date' },
    {
      key: 'person',
      label: mode === 'doctor' ? 'Elder' : t('doctorHeading'),
    },
    { key: 'reason', label: t('apptReasonLabel') },
    { key: 'status', label: 'Status' },
    { key: 'actions', label: '' },
  ];

  const rows = appointments.map((appt) => {
    const statusMap = {
      requested: { cls: styles.statusRequested, text: '○ Requested' },
      confirmed: { cls: styles.statusConfirmed, text: '✓ Confirmed' },
      completed: { cls: styles.statusCompleted, text: '● Completed' },
      cancelled: { cls: styles.statusCancelled, text: '✕ Cancelled' },
    };
    const st = statusMap[appt.status] || {
      cls: '',
      text: appt.status,
    };

    const isDoctor = user?.role === 'doctor';
    const canCancelFamily =
      (user?.role === 'family' || user?.role === 'admin') &&
      (appt.status === 'requested' || appt.status === 'confirmed');

    return {
      id: appt._id,
      date: new Date(appt.dateTime).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      person:
        mode === 'doctor'
          ? appt.elder?.name || 'Elder'
          : appt.doctor?.name || 'Doctor',
      reason: (
        <div>
          <div>{appt.reason}</div>
          {appt.doctorNotes && (
            <div style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
              {appt.doctorNotes}
            </div>
          )}
        </div>
      ),
      status: <span className={st.cls}>{st.text}</span>,
      actions: (
        <div className={styles.row}>
          {isDoctor && appt.status === 'requested' && (
            <>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionPrimary}`}
                onClick={() => runAction(`/appointments/${appt._id}/confirm`)}
              >
                {t('confirmBtn')}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionDanger}`}
                onClick={() => runAction(`/appointments/${appt._id}/cancel`)}
              >
                {t('declineBtn')}
              </button>
            </>
          )}
          {isDoctor && appt.status === 'confirmed' && (
            <>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionPrimary}`}
                onClick={() => {
                  setCompletingAppt(appt);
                  setDoctorNotes('');
                }}
              >
                {t('markCompletedBtn')}
              </button>
              <button
                type="button"
                className={`${styles.actionBtn} ${styles.actionDanger}`}
                onClick={() => runAction(`/appointments/${appt._id}/cancel`)}
              >
                {t('cancelBtn')}
              </button>
            </>
          )}
          {canCancelFamily && (
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionDanger}`}
              onClick={() => runAction(`/appointments/${appt._id}/cancel`)}
            >
              {t('cancelBtn')}
            </button>
          )}
        </div>
      ),
    };
  });

  return (
    <div className={styles.wrap}>
      {canRequest && !showForm && (
        <div>
          <Button variant="primary" onClick={() => setShowForm(true)}>
            {t('requestApptBtn')}
          </Button>
        </div>
      )}

      {canRequest && showForm && (
        <form className={styles.form} onSubmit={handleRequestSubmit} noValidate>
          {!assignedDoctor ? (
            <div>
              <p>{t('assignDoctorFirst')}</p>
              <a
                href="#people-section"
                className={styles.noticeLink}
                onClick={() => setShowForm(false)}
              >
                {t('goToPeopleLink')}
              </a>
            </div>
          ) : (
            <>
              <p>
                <strong>{t('doctorHeading')}:</strong> {assignedDoctor.name}
              </p>
              <Field
                id="appt-dt"
                label={t('apptDateLabel')}
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                errorText={formErrors.dateTime}
              />
              <Field
                id="appt-reason"
                label={t('apptReasonLabel')}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                errorText={formErrors.reason}
              />
              {formServerError && (
                <div className={styles.errorText} role="alert" aria-live="polite">
                  {formServerError}
                </div>
              )}
              <div className={styles.row}>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? t('savingBtn') : t('requestApptBtn')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setShowForm(false)}
                >
                  {t('cancelBtn')}
                </Button>
              </div>
            </>
          )}
        </form>
      )}

      {actionError && (
        <div className={styles.errorText} role="alert" aria-live="polite">
          {actionError}
        </div>
      )}

      {completingAppt && (
        <div className={styles.notesPanel}>
          <Field
            id="doc-notes"
            label={t('doctorNotesLabel')}
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
          />
          <div className={styles.row}>
            <Button
              variant="primary"
              onClick={() =>
                runAction(`/appointments/${completingAppt._id}/complete`, {
                  doctorNotes: doctorNotes.trim(),
                })
              }
            >
              {t('saveBtn')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setCompletingAppt(null)}
            >
              {t('cancelBtn')}
            </Button>
          </div>
        </div>
      )}

      {rows.length === 0 ? (
        <p>{t('emptyAppointments')}</p>
      ) : (
        <LedgerTable columns={columns} rows={rows} />
      )}
    </div>
  );
}

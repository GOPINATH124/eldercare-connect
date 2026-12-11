import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { Button } from '../../components/ui/Button';
import styles from '../Dashboard.module.css';

const STATUS_FORMAT = {
  requested: { symbol: '○', label: 'Requested' },
  confirmed: { symbol: '✓', label: 'Confirmed' },
  completed: { symbol: '●', label: 'Completed' },
  cancelled: { symbol: '✕', label: 'Cancelled' },
};

export function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/appointments/my');
      setAppointments(res.data.appointments || []);
    } catch (err) {
      setError(err.message || 'Could not load appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  if (loading) {
    return <p>Loading appointments...</p>;
  }

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadAppointments}>
          Try again
        </Button>
      </div>
    );
  }

  const columns = [
    { key: 'date', label: 'Date' },
    { key: 'elder', label: 'Elder' },
    { key: 'reason', label: 'Reason' },
    { key: 'status', label: 'Status' },
  ];

  const rows = appointments.map((appt) => {
    const info = STATUS_FORMAT[appt.status] || {
      symbol: '○',
      label: appt.status,
    };
    const isConfirmed = appt.status === 'confirmed';

    return {
      id: appt._id,
      date: new Date(appt.dateTime).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      elder: appt.elder?.name || 'Elder',
      reason: appt.reason,
      status: (
        <span
          className={isConfirmed ? styles.statusConfirmed : styles.statusDefault}
        >
          {info.symbol} {info.label}
        </span>
      ),
    };
  });

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>Appointments</h1>

      {rows.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>No appointments scheduled.</p>
        </div>
      ) : (
        <LedgerTable columns={columns} rows={rows} />
      )}
    </div>
  );
}

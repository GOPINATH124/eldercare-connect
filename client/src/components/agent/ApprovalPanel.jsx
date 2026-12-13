import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSocket } from '../../context/SocketContext';
import styles from './Agent.module.css';

export function ApprovalPanel({ elderId, elderName = '', onChanged }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket;

  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmItem, setConfirmItem] = useState(null); // { item, action: 'approve'|'reject' }

  const canDecide = user && (user.role === 'family' || user.role === 'admin');

  const loadApprovals = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest(`/elders/${elderId}/approvals`);
      const all = res.data.approvals || [];
      setPending(all.filter((a) => a.status === 'pending'));
      setHistory(all.filter((a) => a.status !== 'pending').slice(0, 5));
    } catch (err) {
      setError(err.message || 'Could not load suggestions.');
    } finally {
      setLoading(false);
    }
  }, [elderId]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadApprovals();
    socket.on('approval:new', refresh);
    socket.on('approval:updated', refresh);
    return () => {
      socket.off('approval:new', refresh);
      socket.off('approval:updated', refresh);
    };
  }, [socket, loadApprovals]);

  const handleDecision = async () => {
    if (!confirmItem) return;
    const { item, action } = confirmItem;
    setActionError('');
    setSuccessMsg('');

    try {
      await apiRequest(`/approvals/${item._id}/${action}`, { method: 'PUT' });
      if (action === 'approve') {
        const dtStr = new Date(item.payload.dateTime).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
        setSuccessMsg(`${t('apptRequestedFor')} ${dtStr}`);
      }
      setConfirmItem(null);
      await loadApprovals();
      if (onChanged) onChanged();
    } catch (err) {
      setActionError(err.message || 'Could not save decision.');
      setConfirmItem(null);
    }
  };

  if (loading) return null;
  if (error) {
    return (
      <div className={styles.approvalBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadApprovals}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  if (pending.length === 0 && history.length === 0 && !successMsg) {
    return null;
  }

  return (
    <section id="approvals-panel" className={styles.approvalBox}>
      <h2 style={{ fontSize: 'var(--text-lg)' }}>{t('approvalsTitle')}</h2>

      {successMsg && (
        <p className={styles.successText} role="status" aria-live="polite">
          {successMsg}
        </p>
      )}
      {actionError && (
        <p className={styles.errorText} role="alert" aria-live="polite">
          {actionError}
        </p>
      )}

      {pending.map((item) => {
        const docName = item.payload?.doctor?.name || 'Doctor';
        const dtStr = new Date(item.payload?.dateTime).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
        const expStr = new Date(item.expiresAt).toLocaleString('en-IN', {
          dateStyle: 'short',
          timeStyle: 'short',
        });

        return (
          <div key={item._id} className={styles.approvalItem}>
            <p>
              {elderName && <strong>{elderName} — </strong>}
              <strong>{docName}</strong> • {dtStr}
            </p>
            <p>{item.payload?.reason}</p>
            <p style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
              {t('expiresWord')} {expStr}
            </p>

            {canDecide ? (
              <div className={styles.row}>
                <Button
                  variant="primary"
                  onClick={() => setConfirmItem({ item, action: 'approve' })}
                >
                  {t('approveAndBookBtn')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setConfirmItem({ item, action: 'reject' })}
                >
                  {t('notNowBtn')}
                </Button>
              </div>
            ) : (
              <p style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
                {t('waitingFamilyDecide')}
              </p>
            )}
          </div>
        );
      })}

      {history.length > 0 && (
        <div style={{ borderTop: '1px solid var(--line)', paddingTop: '8px' }}>
          <h3 style={{ fontSize: '15px', marginBottom: '4px' }}>
            {t('pastApprovalsTitle')}
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '14px', color: 'var(--ink-soft)' }}>
            {history.map((h) => (
              <li key={h._id}>
                {h.status} — {h.payload?.reason}
                {h.decidedBy?.name ? ` (${h.decidedBy.name})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {confirmItem && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>
              {confirmItem.action === 'approve'
                ? t('confirmApproveTitle')
                : t('confirmRejectTitle')}
            </h2>
            <p>
              {confirmItem.item.payload?.doctor?.name || 'Doctor'} —{' '}
              {new Date(confirmItem.item.payload?.dateTime).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </p>
            <div className={styles.row}>
              <Button variant="primary" onClick={handleDecision}>
                {confirmItem.action === 'approve'
                  ? t('approveAndBookBtn')
                  : t('notNowBtn')}
              </Button>
              <Button variant="secondary" onClick={() => setConfirmItem(null)}>
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { LedgerTable } from '../ui/LedgerTable';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './Agent.module.css';

export function CareReview({ elderId }) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  const [runError, setRunError] = useState('');

  const canRun = user && (user.role === 'family' || user.role === 'admin');

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/elders/${elderId}/agent/runs`);
      setRuns(res.data.runs || []);
    } catch (err) {
      setError(err.message || 'Could not load care reviews.');
    } finally {
      setLoading(false);
    }
  }, [elderId]);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const handleRunAgent = async () => {
    setRunError('');
    setStarting(true);
    try {
      const res = await apiRequest(`/elders/${elderId}/agent/run`, {
        method: 'POST',
        body: JSON.stringify({ language }),
      });
      const runId = res.data.runId;
      navigate(`/family/elders/${elderId}/care-review/${runId}`);
    } catch (err) {
      setRunError(err.message || 'Could not start care review.');
    } finally {
      setStarting(false);
    }
  };

  const statusMap = {
    running: t('runRunning'),
    completed: t('runCompleted'),
    awaiting_approval: t('runAwaiting'),
    stopped: t('runStopped'),
    failed: t('runFailed'),
  };

  return (
    <div className={styles.wrap}>
      <p>{t('careReviewDesc')}</p>

      {canRun && (
        <div>
          <Button
            variant="primary"
            disabled={starting}
            onClick={handleRunAgent}
          >
            {starting ? t('assistantChecking') : t('runCareReviewBtn')}
          </Button>
        </div>
      )}

      {runError && (
        <p className={styles.errorText} role="alert" aria-live="polite">
          {runError}
        </p>
      )}

      <p className={styles.boundaryNote}>{t('careReviewBoundary')}</p>

      {loading && <p>Loading care reviews...</p>}
      {error && (
        <div>
          <p className={styles.errorText}>{error}</p>
          <Button variant="secondary" onClick={loadRuns}>
            {t('tryAgainBtn')}
          </Button>
        </div>
      )}

      {!loading && !error && runs.length === 0 && <p>{t('emptyRuns')}</p>}

      {!loading && !error && runs.length > 0 && (
        <LedgerTable
          columns={[
            { key: 'time', label: 'Started' },
            { key: 'trigger', label: 'Started by' },
            { key: 'status', label: 'Status' },
            { key: 'action', label: '' },
          ]}
          rows={runs.map((r) => ({
            id: r._id,
            time: new Date(r.startedAt).toLocaleString('en-IN', {
              dateStyle: 'short',
              timeStyle: 'short',
            }),
            trigger:
              r.triggerType === 'manual'
                ? t('triggerManual')
                : t('triggerAlert'),
            status: statusMap[r.status] || r.status,
            action: (
              <Link
                to={`/family/elders/${elderId}/care-review/${r._id}`}
                className={styles.openLink}
              >
                {t('openLink')}
              </Link>
            ),
          }))}
        />
      )}
    </div>
  );
}

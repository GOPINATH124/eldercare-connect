import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../../components/ui/DaySheet';
import { Button } from '../../components/ui/Button';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../../components/agent/Agent.module.css';

function describeStep(step, language, t) {
  if (step.kind === 'blocked') {
    return t('stepBlockedMsg');
  }
  if (step.kind === 'model_message') {
    return step.result?.text || 'Assistant note';
  }

  const isTa = language === 'ta';
  const days = step.args?.days || 7;

  const mapEn = {
    getRecentLogs: `Checked the doses of the last ${days} days`,
    getRecentVitals: 'Looked at the recorded readings',
    getOpenAlerts: 'Checked the open alerts',
    getTaskStatus: 'Checked the caregiver tasks',
    searchRecords: 'Searched the uploaded records',
    notifyFamily: 'Sent a notice to the family',
    requestCaregiverCheck: 'Asked the caregiver to check on the elder',
    proposeAppointment: 'Suggested a doctor visit and asked for approval',
    saveReport: 'Wrote the report',
  };

  const mapTa = {
    getRecentLogs: `கடந்த ${days} நாட்களின் மருந்து பதிவுகளைச் சரிபார்த்தது`,
    getRecentVitals: 'பதிவு செய்யப்பட்ட உடல் அளவுகளைப் பார்த்தது',
    getOpenAlerts: 'திறந்த எச்சரிக்கைகளைச் சரிபார்த்தது',
    getTaskStatus: 'பராமரிப்பாளர் பணிகளைச் சரிபார்த்தது',
    searchRecords: 'பதிவேற்றிய ஆவணங்களில் தேடியது',
    notifyFamily: 'குடும்பத்தினருக்கு அறிவிப்பு அனுப்பியது',
    requestCaregiverCheck: 'பராமரிப்பாளரைச் சரிபார்க்கக் கேட்டது',
    proposeAppointment: 'மருத்துவர் சந்திப்பைப் பரிந்துரைத்து ஒப்புதல் கேட்டது',
    saveReport: 'அறிக்கையை எழுதியது',
  };

  return (isTa ? mapTa[step.toolName] : mapEn[step.toolName]) || step.toolName;
}

export function AgentRun() {
  const { id: elderId, runId } = useParams();
  const { language, t } = useLanguage();

  const [run, setRun] = useState(null);
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTech, setShowTech] = useState(false);

  const loadRun = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest(`/agent/runs/${runId}`);
      setRun(res.data.run);
      setSteps(res.data.steps || []);
    } catch (err) {
      setError(err.message || 'Could not load care review.');
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    loadRun();
  }, [loadRun]);

  // Poll every 3 seconds while running
  useEffect(() => {
    if (!run || run.status !== 'running') return undefined;
    const timer = setInterval(loadRun, 3000);
    return () => clearInterval(timer);
  }, [run, loadRun]);

  if (loading) return <p>Loading care review...</p>;

  if (error) {
    return (
      <div>
        <p className={styles.errorText} role="alert">
          {error}
        </p>
        <Button variant="secondary" onClick={loadRun}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const today = new Date(run.startedAt);
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  // Filter to tool_result, blocked, and model_message for clean step timeline
  const timelineSteps = steps.filter((s) => s.kind !== 'tool_call');

  return (
    <div className={styles.wrap}>
      <div>
        <Link to={`/family/elders/${elderId}`} className={styles.openLink}>
          ← Back to elder
        </Link>
      </div>

      <DaySheet
        dateNumeral={dateNumeral}
        weekday={weekday}
        meta={t('careReviewTitle')}
      >
        {run.status === 'running' ? (
          <p aria-live="polite">
            {t('assistantChecking')} ({steps.length} steps so far)...
          </p>
        ) : (
          <>
            {run.report && (
              <p style={{ fontSize: 'var(--text-md)', marginBottom: '12px' }}>
                {run.report}
              </p>
            )}
            <p style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
              {t('writtenByAssistant')} •{' '}
              {new Date(run.finishedAt || run.startedAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            {(run.status === 'failed' || run.status === 'stopped') && (
              <div style={{ marginTop: '12px' }}>
                {run.errorMessage && (
                  <p className={styles.errorText}>{run.errorMessage}</p>
                )}
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
                  {t('rulesStillWork')}
                </p>
              </div>
            )}
          </>
        )}
      </DaySheet>

      <div className={styles.row}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={showTech}
            onChange={(e) => setShowTech(e.target.checked)}
          />
          <span>{t('showTechDetails')}</span>
        </label>
      </div>

      <ol className={styles.timeline}>
        {timelineSteps.map((step) => {
          const timeStr = new Date(step.createdAt).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <li key={step._id} className={styles.stepItem}>
              <div className={styles.stepHead}>
                <span>{describeStep(step, language, t)}</span>
                <span style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
                  {step.ok ? t('stepOk') : t('stepFail')} • {timeStr}
                </span>
              </div>

              {showTech && (
                <pre className={styles.techPre}>
                  {JSON.stringify(
                    {
                      kind: step.kind,
                      toolName: step.toolName,
                      result: step.result,
                    },
                    null,
                    2
                  )}
                </pre>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

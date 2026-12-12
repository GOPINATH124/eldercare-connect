import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { HoldToSendButton } from '../ui/HoldToSendButton';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './SosBar.module.css';

export function SosBar() {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [elders, setElders] = useState([]);
  const [selectedId, setSelectedId] = useState(
    () => localStorage.getItem('sosElderId') || ''
  );
  const [message, setMessage] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');

  const isSosUser =
    user && (user.role === 'family' || user.role === 'caregiver');

  useEffect(() => {
    if (!isSosUser) return;
    apiRequest('/elders')
      .then((res) => {
        const list = res.data.elders || [];
        setElders(list);
        if (list.length === 1) {
          setSelectedId(list[0]._id);
        } else if (list.length > 1) {
          const saved = localStorage.getItem('sosElderId');
          const valid = list.some((e) => e._id === saved);
          setSelectedId(valid ? saved : list[0]._id);
        }
      })
      .catch(() => {});
  }, [isSosUser]);

  if (!isSosUser || elders.length === 0) {
    return null;
  }

  const handleSelectElder = (id) => {
    setSelectedId(id);
    localStorage.setItem('sosElderId', id);
  };

  const handleTriggerSos = async () => {
    setError('');
    setConfirmation(null);
    const elderObj = elders.find((e) => e._id === selectedId) || elders[0];
    if (!elderObj) return;

    try {
      await apiRequest(`/elders/${elderObj._id}/sos`, {
        method: 'POST',
        body: JSON.stringify({ message: message.trim() }),
      });
      const timeStr = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setConfirmation({ elderName: elderObj.name, time: timeStr });
      setMessage('');
    } catch (err) {
      setError(err.message || 'Could not send SOS.');
    }
  };

  return (
    <aside className={styles.sosBar} aria-label="Emergency SOS">
      <div className={styles.inner}>
        {confirmation ? (
          <div className={styles.confirmBox} role="status" aria-live="assertive">
            <div>
              <strong>
                {t('sosSentPrefix')} {confirmation.elderName} at{' '}
                {confirmation.time}. {t('sosSentSuffix')}
              </strong>{' '}
              <span>{t('sosEmergency112')}</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <a href="tel:112" className={styles.callLink}>
                {t('sosCall112')}
              </a>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setConfirmation(null)}
              >
                OK
              </button>
            </div>
          </div>
        ) : error ? (
          <div className={styles.confirmBox} role="alert" aria-live="assertive">
            <div>
              <strong style={{ color: 'var(--kumkum)' }}>{error}</strong>{' '}
              <span>{t('sosEmergency112')}</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <a href="tel:112" className={styles.callLink}>
                {t('sosCall112')}
              </a>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleTriggerSos}
              >
                {t('tryAgainBtn')}
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.controls}>
            {elders.length > 1 && (
              <select
                aria-label={t('sosWhichElder')}
                value={selectedId}
                onChange={(e) => handleSelectElder(e.target.value)}
                className={styles.select}
              >
                {elders.map((el) => (
                  <option key={el._id} value={el._id}>
                    {el.name}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              aria-label={t('sosWhatHappening')}
              placeholder={t('sosWhatHappening')}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={styles.input}
              maxLength={200}
            />

            <div className={styles.holdWrap}>
              <HoldToSendButton
                label={t('sosHoldLabel')}
                holdingLabel={t('sosHoldingLabel')}
                onConfirm={handleTriggerSos}
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

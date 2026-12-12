import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { Button } from '../components/ui/Button';
import { ElderChat } from '../components/chat/ElderChat';
import { useLanguage } from '../context/LanguageContext';
import { useSocket } from '../context/SocketContext';
import styles from './Dashboard.module.css';

export function MessagesPage() {
  const { t } = useLanguage();
  const socketCtx = useSocket();
  const clearNewMessage = socketCtx?.clearNewMessage;

  const [elders, setElders] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (clearNewMessage) clearNewMessage();
  }, [clearNewMessage]);

  const loadElders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/elders');
      const list = res.data.elders || [];
      setElders(list);
      if (list.length > 0) setSelectedId(list[0]._id);
    } catch (err) {
      setError(err.message || 'Could not load elders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadElders();
  }, [loadElders]);

  if (loading) return <p>Loading messages...</p>;

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadElders}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>{t('messagesTitle')}</h1>

      {elders.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>{t('emptyPatients')}</p>
        </div>
      ) : (
        <>
          <div style={{ maxWidth: '360px' }}>
            <label
              htmlFor="msg-elder-select"
              style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}
            >
              {t('chooseElderLabel')}
            </label>
            <select
              id="msg-elder-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              style={{
                width: '100%',
                minHeight: '48px',
                padding: '0 12px',
                border: '1.5px solid var(--line)',
                borderRadius: 'var(--r-input)',
              }}
            >
              {elders.map((el) => (
                <option key={el._id} value={el._id}>
                  {el.name}
                </option>
              ))}
            </select>
          </div>

          {selectedId && (
            <div className={styles.emptyBox}>
              <div style={{ width: '100%' }}>
                <ElderChat elderId={selectedId} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

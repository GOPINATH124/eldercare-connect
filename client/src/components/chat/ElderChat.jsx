import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSocket } from '../../context/SocketContext';
import styles from './ElderChat.module.css';

const ROLE_WORD = {
  family: 'Family',
  caregiver: 'Caregiver',
  doctor: 'Doctor',
  admin: 'Admin',
};

export function ElderChat({ elderId }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket;

  const [activeTab, setActiveTab] = useState('chat');
  const [messages, setMessages] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const canWrite =
    activeTab === 'chat' ||
    (user && (user.role === 'caregiver' || user.role === 'doctor'));

  const loadMessages = useCallback(
    async (pageNum = 1, appendOlder = false) => {
      if (!appendOlder) setLoading(true);
      setError('');
      try {
        const res = await apiRequest(
          `/elders/${elderId}/messages?page=${pageNum}&limit=30&type=${activeTab}`
        );
        const fetched = (res.data.messages || []).slice().reverse();
        const pag = res.data.pagination || { page: 1, totalPages: 1 };
        setPage(pag.page);
        setTotalPages(pag.totalPages || 1);

        if (appendOlder) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m._id));
            const uniqueOlder = fetched.filter((m) => !existingIds.has(m._id));
            return [...uniqueOlder, ...prev];
          });
        } else {
          setMessages(fetched);
        }
      } catch (err) {
        setError(err.message || 'Could not load messages.');
      } finally {
        setLoading(false);
      }
    },
    [elderId, activeTab]
  );

  useEffect(() => {
    loadMessages(1, false);
  }, [loadMessages]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (msg) => {
      if (msg.elder !== elderId || msg.type !== activeTab) return;
      setMessages((prev) => {
        if (prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg];
      });
    };

    socket.on('message:new', handleNewMessage);
    return () => socket.off('message:new', handleNewMessage);
  }, [socket, elderId, activeTab]);

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSendError('');
    setSending(true);
    try {
      const res = await apiRequest(`/elders/${elderId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: trimmed, type: activeTab }),
      });
      const saved = res.data.message;
      setMessages((prev) => {
        if (prev.some((m) => m._id === saved._id)) return prev;
        return [...prev, saved];
      });
      setText('');
    } catch (err) {
      setSendError(err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (msgId) => {
    try {
      await apiRequest(`/messages/${msgId}`, { method: 'DELETE' });
      setMessages((prev) => prev.filter((m) => m._id !== msgId));
      setConfirmDeleteId(null);
    } catch (err) {
      setSendError(err.message || 'Could not delete message.');
      setConfirmDeleteId(null);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chat'}
          className={`${styles.tabBtn} ${activeTab === 'chat' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          {t('chatTab')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'note'}
          className={`${styles.tabBtn} ${activeTab === 'note' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('note')}
        >
          {t('notesTab')}
        </button>
      </div>

      {page < totalPages && (
        <div>
          <Button
            variant="secondary"
            onClick={() => loadMessages(page + 1, true)}
          >
            {t('loadEarlierBtn')}
          </Button>
        </div>
      )}

      {loading && <p>Loading messages...</p>}

      {error && (
        <div>
          <p className={styles.errorText}>{error}</p>
          <Button variant="secondary" onClick={() => loadMessages(1, false)}>
            {t('tryAgainBtn')}
          </Button>
        </div>
      )}

      {!loading && !error && (
        <div className={styles.log} role="log" aria-live="polite">
          {messages.length === 0 ? (
            <p style={{ color: 'var(--ink-soft)' }}>
              {activeTab === 'chat' ? t('emptyChat') : t('emptyNotes')}
            </p>
          ) : (
            messages.map((msg) => {
              const senderId = msg.sender?._id || msg.sender;
              const isOwn = user && senderId === user.id;
              const canDelete = isOwn || user?.role === 'admin';
              const timeStr = new Date(msg.createdAt).toLocaleTimeString(
                'en-IN',
                { hour: '2-digit', minute: '2-digit' }
              );

              return (
                <div
                  key={msg._id}
                  className={`${styles.msg} ${isOwn ? styles.msgOwn : styles.msgOther}`}
                >
                  <div className={styles.msgHead}>
                    <strong>
                      {msg.sender?.name || 'User'} (
                      {ROLE_WORD[msg.sender?.role] || msg.sender?.role})
                    </strong>
                    <span>{timeStr}</span>
                  </div>
                  <div className={styles.msgText}>{msg.text}</div>

                  {canDelete &&
                    (confirmDeleteId === msg._id ? (
                      <div style={{ marginTop: '6px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ fontSize: '13px' }}>{t('deleteMsgConfirm')}</span>
                        <button
                          type="button"
                          className={styles.deleteBtn}
                          onClick={() => handleDelete(msg._id)}
                        >
                          {t('deleteConfirmBtn')}
                        </button>
                        <button
                          type="button"
                          className={styles.deleteBtn}
                          style={{ color: 'var(--ink-soft)' }}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          {t('cancelBtn')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={styles.deleteBtn}
                        onClick={() => setConfirmDeleteId(msg._id)}
                      >
                        {t('removeItemBtn')}
                      </button>
                    ))}
                </div>
              );
            })
          )}
        </div>
      )}

      {canWrite && (
        <form className={styles.composer} onSubmit={handleSend}>
          <label htmlFor={`chat-box-${elderId}`} style={{ fontWeight: 600 }}>
            {activeTab === 'chat' ? t('chatTab') : t('notesTab')}
          </label>
          <textarea
            id={`chat-box-${elderId}`}
            className={styles.textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('messagePlaceholder')}
            maxLength={1000}
          />
          {sendError && (
            <div className={styles.errorText} role="alert" aria-live="polite">
              {sendError}
            </div>
          )}
          <div className={styles.composerBar}>
            <span className={styles.counter}>{text.length} / 1000</span>
            <Button type="submit" variant="primary" disabled={sending || !text.trim()}>
              {t('sendBtn')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

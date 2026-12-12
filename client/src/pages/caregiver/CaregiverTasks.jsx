import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../../components/ui/DaySheet';
import { Button } from '../../components/ui/Button';
import { TodayDoses } from '../../components/medicine/TodayDoses';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../Dashboard.module.css';

export function CaregiverTasks() {
  const { language, t } = useLanguage();
  const [tasks, setTasks] = useState([]);
  const [elders, setElders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tasksRes, eldersRes] = await Promise.all([
        apiRequest('/tasks/my'),
        apiRequest('/elders'),
      ]);
      const list = (tasksRes.data.tasks || []).sort(
        (a, b) => new Date(a.dueTime) - new Date(b.dueTime)
      );
      setTasks(list);
      setElders(eldersRes.data.elders || []);
    } catch (err) {
      setError(err.message || 'Could not load your tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <p>Loading your tasks...</p>;
  }

  if (error) {
    return (
      <div className={styles.errorBox} role="alert">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadData}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>My tasks</h1>

      {tasks.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>No tasks for you right now.</p>
        </div>
      ) : (
        <DaySheet dateNumeral={dateNumeral} weekday={weekday}>
          <ul className={styles.taskList}>
            {tasks.map((task) => {
              const dueLabel = new Date(task.dueTime).toLocaleTimeString(
                'en-IN',
                { hour: '2-digit', minute: '2-digit' }
              );
              return (
                <li key={task._id} className={styles.taskItem}>
                  <div>
                    <div className={styles.taskTitle}>{task.title}</div>
                    <div className={styles.taskMeta}>
                      {task.elder?.name || 'Elder'}
                    </div>
                  </div>
                  <div className={styles.taskMeta}>Due {dueLabel}</div>
                </li>
              );
            })}
          </ul>
        </DaySheet>
      )}

      <h2 className={styles.pageTitle} style={{ fontSize: 'var(--text-lg)' }}>
        {t('todayDosesTitle')}
      </h2>

      {elders.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>{t('emptyTodayDoses')}</p>
        </div>
      ) : (
        <div className={styles.sheetStack}>
          {elders.map((elder) => (
            <DaySheet
              key={elder._id}
              dateNumeral={dateNumeral}
              weekday={weekday}
              meta={elder.name}
            >
              <TodayDoses elderId={elder._id} />
            </DaySheet>
          ))}
        </div>
      )}
    </div>
  );
}

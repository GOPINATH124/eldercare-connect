import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../../components/ui/DaySheet';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { TodayDoses } from '../../components/medicine/TodayDoses';
import { VitalForm } from '../../components/vitals/VitalForm';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../Dashboard.module.css';

export function CaregiverTasks() {
  const { language, t } = useLanguage();
  const [tasks, setTasks] = useState([]);
  const [doneToday, setDoneToday] = useState([]);
  const [elders, setElders] = useState([]);
  const [selectedElderId, setSelectedElderId] = useState('');
  const [completingId, setCompletingId] = useState(null);
  const [notes, setNotes] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [vitalSavedMsg, setVitalSavedMsg] = useState('');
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

      const elderList = eldersRes.data.elders || [];
      setElders(elderList);
      if (elderList.length > 0 && !selectedElderId) {
        setSelectedElderId(elderList[0]._id);
      }
    } catch (err) {
      setError(err.message || 'Could not load your tasks.');
    } finally {
      setLoading(false);
    }
  }, [selectedElderId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCompleteTask = async (task) => {
    setSavingTask(true);
    try {
      const res = await apiRequest(`/tasks/${task._id}/complete`, {
        method: 'PUT',
        body: JSON.stringify({ notes: notes.trim() }),
      });
      const completed = res.data.task;
      setTasks((prev) => prev.filter((item) => item._id !== task._id));
      setDoneToday((prev) => [
        { ...task, ...completed, elder: task.elder },
        ...prev,
      ]);
      setCompletingId(null);
      setNotes('');
    } catch (err) {
      setError(err.message || 'Could not complete task.');
    } finally {
      setSavingTask(false);
    }
  };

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
      <h1 className={styles.pageTitle}>{t('todayDosesTitle')}</h1>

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

      <h2 className={styles.pageTitle} style={{ fontSize: 'var(--text-lg)' }}>
        My tasks
      </h2>

      {tasks.length === 0 ? (
        <div className={styles.emptyBox}>
          <p>{t('emptyTasks')}</p>
        </div>
      ) : (
        <DaySheet dateNumeral={dateNumeral} weekday={weekday}>
          <ul className={styles.taskList}>
            {tasks.map((task) => {
              const dueTimeObj = new Date(task.dueTime);
              const isOverdue = dueTimeObj < new Date();
              const dueLabel = dueTimeObj.toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
              });
              const isOpen = completingId === task._id;

              return (
                <li key={task._id} className={styles.taskItem} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                    <div>
                      <div className={styles.taskTitle}>
                        {task.title}{' '}
                        {isOverdue && (
                          <span style={{ color: 'var(--kumkum)', fontSize: '15px', marginLeft: '8px' }}>
                            {t('taskOverdueWord')}
                          </span>
                        )}
                      </div>
                      <div className={styles.taskMeta}>
                        {task.elder?.name || 'Elder'} • Due {dueLabel}
                      </div>
                    </div>

                    {!isOpen && (
                      <Button
                        variant="primary"
                        onClick={() => {
                          setCompletingId(task._id);
                          setNotes('');
                        }}
                      >
                        {t('markDoneBtn')}
                      </Button>
                    )}
                  </div>

                  {isOpen && (
                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <Field
                        id={`notes-${task._id}`}
                        label={t('taskNotesLabel')}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <Button
                          variant="primary"
                          disabled={savingTask}
                          onClick={() => handleCompleteTask(task)}
                        >
                          {savingTask ? t('savingBtn') : t('saveBtn')}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => setCompletingId(null)}
                        >
                          {t('cancelBtn')}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </DaySheet>
      )}

      {doneToday.length > 0 && (
        <DaySheet dateNumeral={dateNumeral} weekday={t('doneTodayTitle')}>
          <ul className={styles.taskList}>
            {doneToday.map((tk) => (
              <li key={tk._id} className={styles.taskItem}>
                <div>
                  <div className={styles.taskTitle}>
                    {t('taskDoneWord')} — {tk.title}
                  </div>
                  <div className={styles.taskMeta}>
                    {tk.elder?.name || 'Elder'}
                    {tk.notes ? ` • ${tk.notes}` : ''}
                  </div>
                </div>
                <div className={styles.taskMeta}>
                  {new Date(tk.completedAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </li>
            ))}
          </ul>
        </DaySheet>
      )}

      {elders.length > 0 && (
        <section className={styles.emptyBox}>
          <h2 className={styles.pageTitle} style={{ fontSize: 'var(--text-lg)' }}>
            {t('recordVitalsTitle')}
          </h2>

          <div style={{ width: '100%', maxWidth: '360px' }}>
            <label htmlFor="cg-vital-elder" style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}>
              {t('chooseElderLabel')}
            </label>
            <select
              id="cg-vital-elder"
              value={selectedElderId}
              onChange={(e) => {
                setSelectedElderId(e.target.value);
                setVitalSavedMsg('');
              }}
              style={{ width: '100%', minHeight: '48px', padding: '0 12px', border: '1.5px solid var(--line)', borderRadius: 'var(--r-input)' }}
            >
              {elders.map((el) => (
                <option key={el._id} value={el._id}>
                  {el.name}
                </option>
              ))}
            </select>
          </div>

          {selectedElderId && (
            <div style={{ width: '100%' }}>
              <VitalForm
                elderId={selectedElderId}
                onSaved={() => setVitalSavedMsg('Vital recorded.')}
              />
            </div>
          )}
          {vitalSavedMsg && (
            <p style={{ color: 'var(--teal-deep)', fontWeight: 600 }}>
              {vitalSavedMsg}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

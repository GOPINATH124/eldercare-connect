import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../../components/ui/DaySheet';
import { PillGrid } from '../../components/ui/PillGrid';
import { DoseMark } from '../../components/ui/DoseMark';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { MedicineForm, formatTimeChip } from '../../components/medicine/MedicineForm';
import { TodayDoses } from '../../components/medicine/TodayDoses';
import { TaskForm } from '../../components/tasks/TaskForm';
import { VitalForm } from '../../components/vitals/VitalForm';
import { VitalsChart } from '../../components/vitals/VitalsChart';
import { AppointmentList } from '../../components/appointments/AppointmentList';
import { ElderChat } from '../../components/chat/ElderChat';
import { DailySummary } from '../../components/summary/DailySummary';
import { VoiceReminders } from '../../components/voice/VoiceReminders';
import { DocumentList } from '../../components/records/DocumentList';
import { AskRecords } from '../../components/records/AskRecords';
import { CareReview } from '../../components/agent/CareReview';
import { ApprovalPanel } from '../../components/agent/ApprovalPanel';
import { AdherenceReport } from '../../components/reports/AdherenceReport';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAlerts } from '../../context/AlertContext';
import styles from './ElderPages.module.css';

function getDayPart(isoDate) {
  const hourStr = new Date(isoDate).toLocaleString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  });
  const hour = Number(hourStr);
  if (hour >= 5 && hour <= 11) return 'morning';
  if (hour >= 12 && hour <= 15) return 'noon';
  if (hour >= 16 && hour <= 19) return 'evening';
  return 'night';
}

function buildWeekGrid(logs, language) {
  const days = [];
  const slotMap = {};

  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const label = d.toLocaleDateString(
      language === 'ta' ? 'ta-IN' : 'en-IN',
      { weekday: 'short', day: 'numeric' }
    );
    slotMap[key] = {
      day: label,
      slots: { morning: 'pending', noon: 'pending', evening: 'pending', night: 'pending' },
    };
    days.push(key);
  }

  const priority = { missed: 3, pending: 2, taken: 1 };
  logs.forEach((log) => {
    const dayKey = new Date(log.scheduledTime).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    const part = getDayPart(log.scheduledTime);
    if (!slotMap[dayKey]) return;

    const current = slotMap[dayKey].slots[part];
    if ((priority[log.status] || 0) >= (priority[current] || 0)) {
      slotMap[dayKey].slots[part] = log.status;
    }
  });

  return days.map((k) => slotMap[k]);
}

export function ElderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const alertCtx = useAlerts();
  const refreshKey = alertCtx?.refreshKey || 0;

  const [elder, setElder] = useState(null);
  const [logs, setLogs] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [latestVitals, setLatestVitals] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Medicine UI states
  const [showMedForm, setShowMedForm] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [showStopped, setShowStopped] = useState(false);
  const [stoppingMed, setStoppingMed] = useState(null);
  const [medActionError, setMedActionError] = useState('');

  // Task UI states
  const [taskFilter, setTaskFilter] = useState('all');
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  // Vital UI states
  const [vitalRefresh, setVitalRefresh] = useState(0);
  const [deletingVital, setDeletingVital] = useState(null);
  const [readyDocsCount, setReadyDocsCount] = useState(0);

  // People lookup states
  const [cgEmail, setCgEmail] = useState('');
  const [cgMatch, setCgMatch] = useState(null);
  const [cgError, setCgError] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docMatch, setDocMatch] = useState(null);
  const [docError, setDocError] = useState('');

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const canManage = user && (user.role === 'family' || user.role === 'admin');
  const canEditMedicines =
    user && ['family', 'admin'].includes(user.role);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const today = new Date();
      const sixDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
      const toStr = today.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const fromStr = sixDaysAgo.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

      const [elderRes, logsRes, medsRes, tasksRes, latestRes] = await Promise.all([
        apiRequest(`/elders/${id}`),
        apiRequest(`/elders/${id}/logs?from=${fromStr}&to=${toStr}`),
        apiRequest(`/elders/${id}/medicines`),
        apiRequest(`/elders/${id}/tasks`),
        apiRequest(`/elders/${id}/vitals/latest`),
      ]);

      setElder(elderRes.data.elder);
      setLogs(logsRes.data.logs || []);
      setMedicines(medsRes.data.medicines || []);
      setTasks(tasksRes.data.tasks || []);
      setLatestVitals(latestRes.data.latest || {});
    } catch (err) {
      setError(err.message || 'Could not load elder profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const handleLookup = async (role) => {
    const email = role === 'caregiver' ? cgEmail.trim() : docEmail.trim();
    if (role === 'caregiver') {
      setCgError('');
      setCgMatch(null);
    } else {
      setDocError('');
      setDocMatch(null);
    }
    if (!email) return;

    try {
      const res = await apiRequest(
        `/users/lookup?email=${encodeURIComponent(email)}&role=${role}`
      );
      if (role === 'caregiver') setCgMatch(res.data.user);
      else setDocMatch(res.data.user);
    } catch {
      if (role === 'caregiver') setCgError(t('noCaregiverMatch'));
      else setDocError(t('noDoctorMatch'));
    }
  };

  const handleAssign = async (role) => {
    try {
      if (role === 'caregiver' && cgMatch) {
        await apiRequest(`/elders/${id}/assign-caregiver`, {
          method: 'PUT',
          body: JSON.stringify({ caregiverId: cgMatch.id }),
        });
        setCgEmail('');
        setCgMatch(null);
      } else if (role === 'doctor' && docMatch) {
        await apiRequest(`/elders/${id}/assign-doctor`, {
          method: 'PUT',
          body: JSON.stringify({ doctorId: docMatch.id }),
        });
        setDocEmail('');
        setDocMatch(null);
      }
      await loadData();
    } catch (err) {
      if (role === 'caregiver') setCgError(err.message);
      else setDocError(err.message);
    }
  };

  const handleStopMedicine = async () => {
    if (!stoppingMed) return;
    setMedActionError('');
    try {
      await apiRequest(`/elders/${id}/medicines/${stoppingMed._id}`, {
        method: 'DELETE',
      });
      setStoppingMed(null);
      await loadData();
    } catch (err) {
      setMedActionError(err.message || 'Could not stop medicine.');
      setStoppingMed(null);
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    try {
      await apiRequest(`/tasks/${deletingTask._id}`, { method: 'DELETE' });
      setDeletingTask(null);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not delete task.');
      setDeletingTask(null);
    }
  };

  const handleDeleteVital = async () => {
    if (!deletingVital) return;
    try {
      await apiRequest(`/vitals/${deletingVital.id}`, { method: 'DELETE' });
      setDeletingVital(null);
      setVitalRefresh((v) => v + 1);
      await loadData();
    } catch (err) {
      setError(err.message || 'Could not delete vital reading.');
      setDeletingVital(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/elders/${id}`, { method: 'DELETE' });
      navigate('/family/elders', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not delete elder.');
      setShowDeleteDialog(false);
      setDeleting(false);
    }
  };

  if (loading) return <p>Loading elder profile...</p>;

  if (error) {
    return (
      <div className={styles.errorBox} role="alert" aria-live="polite">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadData}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const weekData = buildWeekGrid(logs, language);
  const visibleMedicines = showStopped
    ? medicines
    : medicines.filter((m) => m.active);

  const medColumns = [
    { key: 'name', label: t('medNameLabel') },
    { key: 'dosage', label: t('dosageLabel') },
    { key: 'times', label: t('timesLabel') },
    { key: 'dates', label: t('startDateLabel') },
    { key: 'status', label: 'Status' },
    ...(canEditMedicines ? [{ key: 'actions', label: '' }] : []),
  ];

  const medRows = visibleMedicines.map((med) => {
    const startStr = new Date(med.startDate).toLocaleDateString('en-IN');
    const endStr = med.endDate
      ? ` – ${new Date(med.endDate).toLocaleDateString('en-IN')}`
      : '';

    return {
      id: med._id,
      name: med.name,
      dosage: med.dosage,
      times: (
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          {(med.times || []).map((tm) => (
            <span
              key={tm}
              style={{
                padding: '2px 8px',
                border: '1px solid var(--line)',
                background: 'var(--jasmine)',
                fontSize: '14px',
              }}
            >
              {formatTimeChip(tm)}
            </span>
          ))}
        </div>
      ),
      dates: `${startStr}${endStr}`,
      status: med.active ? t('activeStatus') : t('stoppedStatus'),
      actions: canEditMedicines ? (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={styles.inlineBtn}
            onClick={() => {
              setEditingMed(med);
              setShowMedForm(true);
            }}
          >
            {t('editBtn')}
          </button>
          {canManage && med.active && (
            <button
              type="button"
              className={styles.inlineBtn}
              style={{ borderColor: 'var(--kumkum)', color: 'var(--kumkum)' }}
              onClick={() => setStoppingMed(med)}
            >
              {t('stopBtn')}
            </button>
          )}
        </div>
      ) : null,
    };
  });

  const filteredTasks = tasks.filter((tk) =>
    taskFilter === 'all' ? true : tk.status === taskFilter
  );

  const taskColumns = [
    { key: 'title', label: t('taskTitleLabel') },
    { key: 'caregiver', label: t('taskCaregiverLabel') },
    { key: 'due', label: t('taskDueLabel') },
    { key: 'status', label: 'Status' },
    ...(canManage ? [{ key: 'actions', label: '' }] : []),
  ];

  const taskRows = filteredTasks.map((tk) => {
    const isDone = tk.status === 'done';
    const doneTime = tk.completedAt
      ? new Date(tk.completedAt).toLocaleString('en-IN', {
          dateStyle: 'short',
          timeStyle: 'short',
        })
      : '';
    return {
      id: tk._id,
      title: (
        <div>
          <div>{tk.title}</div>
          {isDone && tk.notes && (
            <div style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
              {tk.notes}
            </div>
          )}
        </div>
      ),
      caregiver: tk.assignedTo?.name || '—',
      due: new Date(tk.dueTime).toLocaleString('en-IN', {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
      status: isDone ? (
        <span style={{ color: 'var(--teal-deep)', fontWeight: 600 }}>
          {t('taskDoneWord')} {doneTime ? `(${doneTime})` : ''}
        </span>
      ) : (
        <span>{t('taskPendingWord')}</span>
      ),
      actions: canManage ? (
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className={styles.inlineBtn}
            onClick={() => {
              setEditingTask(tk);
              setShowTaskForm(true);
            }}
          >
            {t('editBtn')}
          </button>
          <button
            type="button"
            className={styles.inlineBtn}
            style={{ borderColor: 'var(--kumkum)', color: 'var(--kumkum)' }}
            onClick={() => setDeletingTask(tk)}
          >
            {t('removeItemBtn')}
          </button>
        </div>
      ) : null,
    };
  });

  const vitalLabels = [
    { key: 'bp', label: t('vitalBp') },
    { key: 'sugar', label: t('vitalSugar') },
    { key: 'pulse', label: t('vitalPulse') },
    { key: 'weight', label: t('vitalWeight') },
    { key: 'temperature', label: t('vitalTemp') },
  ];

  return (
    <div className={styles.page}>
      <DaySheet
        dateNumeral={dateNumeral}
        weekday={weekday}
        meta={`${t('ageLabel')} ${elder.age}`}
      >
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.pageTitle}>{elder.name}</h1>
            {elder.address && (
              <p style={{ color: 'var(--ink-soft)' }}>{elder.address}</p>
            )}
          </div>
          {canManage && (
            <div className={styles.row}>
              <Button
                variant="secondary"
                onClick={() => navigate(`/family/elders/${id}/edit`)}
              >
                {t('editBtn')}
              </Button>
              <Button
                variant="danger"
                onClick={() => setShowDeleteDialog(true)}
              >
                {t('deleteElderBtn')}
              </Button>
            </div>
          )}
        </div>
      </DaySheet>

      {/* Pending Care Assistant Approvals */}
      <ApprovalPanel elderId={id} elderName={elder.name} onChanged={loadData} />

      {/* Daily Summary */}
      <DailySummary elderId={id} />

      {/* Today's doses */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('todayDosesTitle')}</h2>
        <TodayDoses elderId={id} onDoseMarked={loadData} />
      </section>

      {/* Medicines section */}
      <section className={styles.sectionBox}>
        <div className={styles.headerRow} style={{ marginBottom: '12px' }}>
          <h2 className={styles.sectionTitle} style={{ marginBottom: 0, borderBottom: 'none' }}>
            {t('medicinesTitle')}
          </h2>
          <div className={styles.row}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showStopped}
                onChange={(e) => setShowStopped(e.target.checked)}
              />
              <span>{t('showStoppedLabel')}</span>
            </label>
            {canEditMedicines && !showMedForm && (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingMed(null);
                  setShowMedForm(true);
                }}
              >
                {t('addMedicineBtn')}
              </Button>
            )}
          </div>
        </div>

        {medActionError && (
          <div className={styles.errorBox} role="alert" aria-live="polite" style={{ marginBottom: '12px' }}>
            <span className={styles.errorText}>{medActionError}</span>
          </div>
        )}

        {showMedForm && (
          <MedicineForm
            elderId={id}
            initialMedicine={editingMed}
            onSaved={() => {
              setShowMedForm(false);
              setEditingMed(null);
              loadData();
            }}
            onCancel={() => {
              setShowMedForm(false);
              setEditingMed(null);
            }}
          />
        )}

        {visibleMedicines.length === 0 ? (
          <p>{t('emptyMedicines')}</p>
        ) : (
          <LedgerTable columns={medColumns} rows={medRows} />
        )}
      </section>

      {/* Tasks section */}
      <section className={styles.sectionBox}>
        <div className={styles.headerRow} style={{ marginBottom: '12px' }}>
          <h2 className={styles.sectionTitle} style={{ marginBottom: 0, borderBottom: 'none' }}>
            {t('tasksTitle')}
          </h2>
          <div className={styles.row}>
            {['all', 'pending', 'done'].map((f) => (
              <button
                key={f}
                type="button"
                className={styles.inlineBtn}
                style={
                  taskFilter === f
                    ? { backgroundColor: 'var(--teal-deep)', color: 'var(--paper)', borderColor: 'var(--teal-deep)' }
                    : {}
                }
                onClick={() => setTaskFilter(f)}
              >
                {f === 'all'
                  ? t('filterAll')
                  : f === 'pending'
                  ? t('filterPending')
                  : t('filterDone')}
              </button>
            ))}
            {canManage && !showTaskForm && (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingTask(null);
                  setShowTaskForm(true);
                }}
              >
                {t('addTaskBtn')}
              </Button>
            )}
          </div>
        </div>

        {showTaskForm && (
          <TaskForm
            elderId={id}
            caregivers={elder.caregivers || []}
            initialTask={editingTask}
            onSaved={() => {
              setShowTaskForm(false);
              setEditingTask(null);
              loadData();
            }}
            onCancel={() => {
              setShowTaskForm(false);
              setEditingTask(null);
            }}
          />
        )}

        {taskRows.length === 0 ? (
          <p>{t('emptyElderTasks')}</p>
        ) : (
          <LedgerTable columns={taskColumns} rows={taskRows} />
        )}
      </section>

      {/* Vitals section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('vitalsTitle')}</h2>

        <h3 style={{ fontSize: 'var(--text-base)', marginBottom: '8px' }}>
          {t('latestVitalsTitle')}
        </h3>
        <ul className={styles.plainList} style={{ marginBottom: '20px' }}>
          {vitalLabels.map((item) => {
            const r = latestVitals[item.key];
            if (!r) {
              return (
                <li key={item.key}>
                  {item.label}: {t('noReadingYet')}
                </li>
              );
            }
            const valText =
              r.type === 'bp' ? `${r.value}/${r.value2} ${r.unit}` : `${r.value} ${r.unit}`;
            const dateText = new Date(r.recordedAt).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
            });
            return (
              <li key={item.key}>
                <strong>{item.label}</strong> {valText}, {dateText}
              </li>
            );
          })}
        </ul>

        <div style={{ marginBottom: '24px' }}>
          <VitalForm
            elderId={id}
            onSaved={() => {
              setVitalRefresh((v) => v + 1);
              loadData();
            }}
          />
        </div>

        <h3 style={{ fontSize: 'var(--text-base)', marginBottom: '12px' }}>
          {t('vitalsTrendTitle')}
        </h3>
        <VitalsChart
          elderId={id}
          refreshTrigger={vitalRefresh}
          canDelete={canManage}
          onRequestDelete={(row) => setDeletingVital(row)}
        />
      </section>

      {/* Appointments section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('appointmentsTitle')}</h2>
        <AppointmentList
          elderId={id}
          assignedDoctor={elder.doctor}
          mode="family"
        />
      </section>

      {/* Chat and Care notes section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('messagesTitle')}</h2>
        <ElderChat elderId={id} />
      </section>

      {/* Voice reminders section (family and admin only) */}
      {canManage && (
        <section className={styles.sectionBox}>
          <h2 className={styles.sectionTitle}>{t('voiceTitle')}</h2>
          <VoiceReminders elder={elder} onUpdated={loadData} />
        </section>
      )}

      {/* Records & Ask the Records */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('recordsTitle')}</h2>
        <DocumentList
          elderId={id}
          readOnly={user?.role === 'doctor'}
          onReadyCountChange={setReadyDocsCount}
        />
      </section>

      <AskRecords elderId={id} hasReadyDocs={readyDocsCount > 0} />

      {/* Care review section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('careReviewTitle')}</h2>
        <CareReview elderId={id} />
      </section>

      {/* Reports section (family, doctor, admin only — hidden from caregivers) */}
      {user && ['family', 'doctor', 'admin'].includes(user.role) && (
        <section className={styles.sectionBox}>
          <h2 className={styles.sectionTitle}>{t('reportsTitle')}</h2>
          <AdherenceReport elderId={id} />
        </section>
      )}

      {/* People section */}
      <section id="people-section" className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('peopleSection')}</h2>

        <p>
          <strong>{t('caregiversHeading')}:</strong>{' '}
          {elder.caregivers?.length > 0
            ? elder.caregivers.map((c) => c.name).join(', ')
            : t('noneAssigned')}
        </p>

        {canManage && (
          <div style={{ marginTop: '12px', marginBottom: '20px' }}>
            <div className={styles.row}>
              <div style={{ flex: 1, maxWidth: '360px' }}>
                <Field
                  id="find-caregiver"
                  label={t('caregiversHeading')}
                  type="email"
                  value={cgEmail}
                  onChange={(e) => setCgEmail(e.target.value)}
                  placeholder={t('findByEmailPlaceholder')}
                  errorText={cgError}
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => handleLookup('caregiver')}
              >
                {t('findBtn')}
              </Button>
            </div>
            {cgMatch && (
              <div className={styles.matchBox}>
                <span>
                  {cgMatch.name} ({cgMatch.role})
                </span>
                <Button
                  variant="primary"
                  onClick={() => handleAssign('caregiver')}
                >
                  {t('confirmAssignBtn')}
                </Button>
              </div>
            )}
          </div>
        )}

        <p>
          <strong>{t('doctorHeading')}:</strong>{' '}
          {elder.doctor ? elder.doctor.name : t('noneAssigned')}
        </p>

        {canManage && (
          <div style={{ marginTop: '12px' }}>
            <div className={styles.row}>
              <div style={{ flex: 1, maxWidth: '360px' }}>
                <Field
                  id="find-doctor"
                  label={t('doctorHeading')}
                  type="email"
                  value={docEmail}
                  onChange={(e) => setDocEmail(e.target.value)}
                  placeholder={t('findByEmailPlaceholder')}
                  errorText={docError}
                />
              </div>
              <Button
                variant="secondary"
                onClick={() => handleLookup('doctor')}
              >
                {t('findBtn')}
              </Button>
            </div>
            {docMatch && (
              <div className={styles.matchBox}>
                <span>
                  {docMatch.name} ({docMatch.role})
                </span>
                <Button
                  variant="primary"
                  onClick={() => handleAssign('doctor')}
                >
                  {t('confirmAssignBtn')}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* This week PillGrid */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('thisWeekSection')}</h2>
        {logs.length === 0 ? (
          <p>{t('noLogsWeek')}</p>
        ) : (
          <>
            <PillGrid data={weekData} language={language} />
            <div className={styles.legend}>
              <span>{t('legendLabel')}</span>
              <DoseMark status="taken" language={language} showLabel />
              <DoseMark status="pending" language={language} showLabel />
              <DoseMark status="missed" language={language} showLabel />
              <span>(Phone-confirmed doses also count as taken)</span>
            </div>
          </>
        )}
      </section>

      {/* Health section */}
      <section className={styles.sectionBox}>
        <h2 className={styles.sectionTitle}>{t('healthSection')}</h2>

        <p>
          <strong>{t('conditionsLabel')}:</strong>
        </p>
        {elder.conditions?.length > 0 ? (
          <ul className={styles.plainList}>
            {elder.conditions.map((c, idx) => (
              <li key={idx}>{c}</li>
            ))}
          </ul>
        ) : (
          <p>{t('noConditions')}</p>
        )}

        <p style={{ marginTop: '16px' }}>
          <strong>{t('allergiesLabel')}:</strong>
        </p>
        {elder.allergies?.length > 0 ? (
          <ul className={styles.plainList}>
            {elder.allergies.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
        ) : (
          <p>{t('noAllergies')}</p>
        )}

        <p style={{ marginTop: '16px', marginBottom: '8px' }}>
          <strong>{t('contactsLabel')}:</strong>
        </p>
        {elder.emergencyContacts?.length > 0 ? (
          <LedgerTable
            columns={[
              { key: 'name', label: t('contactName') },
              { key: 'phone', label: t('contactPhone') },
              { key: 'relation', label: t('contactRelation') },
            ]}
            rows={elder.emergencyContacts.map((c, i) => ({
              id: i,
              name: c.name,
              phone: c.phone,
              relation: c.relation || '—',
            }))}
          />
        ) : (
          <p>{t('noContacts')}</p>
        )}
      </section>

      {/* Stop medicine confirmation dialog */}
      {stoppingMed && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>{t('stopMedTitle')}</h2>
            <p>
              {t('stopMedConfirm')} <strong>{stoppingMed.name}</strong>?
            </p>
            <div className={styles.row}>
              <Button variant="danger" onClick={handleStopMedicine}>
                {t('yesStopBtn')}
              </Button>
              <Button variant="secondary" onClick={() => setStoppingMed(null)}>
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete task confirmation dialog */}
      {deletingTask && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>{t('deleteTaskTitle')}</h2>
            <p>
              {t('deleteTaskConfirm')} <strong>{deletingTask.title}</strong>?
            </p>
            <div className={styles.row}>
              <Button variant="danger" onClick={handleDeleteTask}>
                {t('deleteConfirmBtn')}
              </Button>
              <Button variant="secondary" onClick={() => setDeletingTask(null)}>
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete vital confirmation dialog */}
      {deletingVital && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>{t('deleteVitalTitle')}</h2>
            <p>
              {t('deleteVitalConfirm')} ({deletingVital.fullDate})
            </p>
            <div className={styles.row}>
              <Button variant="danger" onClick={handleDeleteVital}>
                {t('deleteConfirmBtn')}
              </Button>
              <Button variant="secondary" onClick={() => setDeletingVital(null)}>
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete elder confirmation dialog */}
      {showDeleteDialog && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>{t('deleteConfirmTitle')}</h2>
            <p>
              {t('deleteConfirmBody')} <strong>{elder.name}</strong>?
            </p>
            <div className={styles.row}>
              <Button
                variant="danger"
                disabled={deleting}
                onClick={handleDelete}
              >
                {t('deleteConfirmBtn')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setShowDeleteDialog(false)}
              >
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

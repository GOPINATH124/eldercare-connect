import { useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { useLanguage } from '../../context/LanguageContext';
import styles from './TaskForm.module.css';

function toLocalDateTimeInput(dateValue) {
  const d = dateValue ? new Date(dateValue) : new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function TaskForm({ elderId, caregivers = [], initialTask, onSaved, onCancel }) {
  const { t } = useLanguage();
  const isEdit = Boolean(initialTask);

  const [title, setTitle] = useState(initialTask?.title || '');
  const [description, setDescription] = useState(initialTask?.description || '');
  const [assignedTo, setAssignedTo] = useState(
    initialTask?.assignedTo?._id || initialTask?.assignedTo || caregivers[0]?._id || ''
  );
  const [dueTime, setDueTime] = useState(
    toLocalDateTimeInput(initialTask?.dueTime)
  );

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (caregivers.length === 0) {
    return (
      <div className={styles.form}>
        <p>{t('assignCaregiverFirst')}</p>
        <a href="#people-section" className={styles.noticeLink} onClick={onCancel}>
          {t('goToPeopleLink')}
        </a>
        <div>
          <Button variant="secondary" onClick={onCancel}>
            {t('cancelBtn')}
          </Button>
        </div>
      </div>
    );
  }

  const validate = () => {
    const errs = {};
    if (!title.trim()) errs.title = t('errTaskTitle');
    if (!dueTime) errs.dueTime = t('errTaskDue');
    if (!assignedTo) errs.assignedTo = t('errTaskCaregiver');
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setErrors({});
    setSubmitting(true);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      assignedTo,
      dueTime: new Date(dueTime).toISOString(),
    };

    try {
      if (isEdit) {
        await apiRequest(`/tasks/${initialTask._id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/elders/${elderId}/tasks`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setServerError(err.message || 'Could not save task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h3 className={styles.heading}>
        {isEdit ? t('editTaskTitle') : t('addTaskTitle')}
      </h3>

      <Field
        id="task-title"
        label={t('taskTitleLabel')}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        errorText={errors.title}
      />

      <Field
        id="task-desc"
        label={t('taskDescLabel')}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <div>
        <label className={styles.label} htmlFor="task-caregiver">
          {t('taskCaregiverLabel')}
        </label>
        <select
          id="task-caregiver"
          value={assignedTo}
          onChange={(e) => setAssignedTo(e.target.value)}
          className={styles.select}
        >
          {caregivers.map((cg) => (
            <option key={cg._id} value={cg._id}>
              {cg.name}
            </option>
          ))}
        </select>
        {errors.assignedTo && (
          <div className={styles.errorText} role="alert" aria-live="polite">
            {errors.assignedTo}
          </div>
        )}
      </div>

      <Field
        id="task-due"
        label={t('taskDueLabel')}
        type="datetime-local"
        value={dueTime}
        onChange={(e) => setDueTime(e.target.value)}
        errorText={errors.dueTime}
      />

      {serverError && (
        <div className={styles.errorText} role="alert" aria-live="polite">
          {serverError}
        </div>
      )}

      <div className={styles.row}>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? t('savingBtn') : t('saveBtn')}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t('cancelBtn')}
        </Button>
      </div>
    </form>
  );
}

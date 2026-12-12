import { useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { useLanguage } from '../../context/LanguageContext';
import styles from './MedicineForm.module.css';

export function formatTimeChip(hhmm) {
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export function MedicineForm({ elderId, initialMedicine, onSaved, onCancel }) {
  const { t } = useLanguage();
  const isEdit = Boolean(initialMedicine);

  const [name, setName] = useState(initialMedicine?.name || '');
  const [dosage, setDosage] = useState(initialMedicine?.dosage || '');
  const [times, setTimes] = useState(initialMedicine?.times || []);
  const [timeInput, setTimeInput] = useState('08:00');
  const [startDate, setStartDate] = useState(
    initialMedicine?.startDate
      ? new Date(initialMedicine.startDate).toISOString().slice(0, 10)
      : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  );
  const [endDate, setEndDate] = useState(
    initialMedicine?.endDate
      ? new Date(initialMedicine.endDate).toISOString().slice(0, 10)
      : ''
  );
  const [instructions, setInstructions] = useState(
    initialMedicine?.instructions || ''
  );

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAddTime = () => {
    if (!timeInput) return;
    if (!times.includes(timeInput)) {
      setTimes([...times, timeInput].sort());
      setErrors((prev) => ({ ...prev, times: '' }));
    }
  };

  const handleRemoveTime = (timeToRemove) => {
    setTimes(times.filter((item) => item !== timeToRemove));
  };

  const validate = () => {
    const errs = {};
    if (!name.trim()) errs.name = t('errMedName');
    if (!dosage.trim()) errs.dosage = t('errMedDosage');
    if (times.length === 0) errs.times = t('errMedTimes');
    if (endDate && startDate && new Date(endDate) < new Date(startDate)) {
      errs.endDate = t('errMedEndDate');
    }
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
      name: name.trim(),
      dosage: dosage.trim(),
      times,
      startDate,
      endDate: endDate || null,
      instructions: instructions.trim(),
    };

    try {
      if (isEdit) {
        await apiRequest(
          `/elders/${elderId}/medicines/${initialMedicine._id}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          }
        );
      } else {
        await apiRequest(`/elders/${elderId}/medicines`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setServerError(err.message || 'Could not save medicine.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h3 className={styles.heading}>
        {isEdit ? t('editMedicineTitle') : t('addMedicineTitle')}
      </h3>

      <Field
        id="med-name"
        label={t('medNameLabel')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        errorText={errors.name}
      />

      <Field
        id="med-dosage"
        label={t('dosageLabel')}
        value={dosage}
        onChange={(e) => setDosage(e.target.value)}
        placeholder={t('dosagePlaceholder')}
        errorText={errors.dosage}
      />

      <div>
        <label htmlFor="med-time-input" style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>
          {t('timesLabel')}
        </label>
        <div className={styles.row}>
          <input
            id="med-time-input"
            type="time"
            value={timeInput}
            onChange={(e) => setTimeInput(e.target.value)}
            className={styles.timeInput}
          />
          <Button variant="secondary" onClick={handleAddTime}>
            {t('addTimeBtn')}
          </Button>
        </div>
        {times.length > 0 && (
          <div className={styles.chips}>
            {times.map((tm) => (
              <span key={tm} className={styles.chip}>
                {formatTimeChip(tm)}
                <button
                  type="button"
                  className={styles.chipRemove}
                  onClick={() => handleRemoveTime(tm)}
                  aria-label={`Remove ${tm}`}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        {errors.times && (
          <div className={styles.errorText} role="alert" aria-live="polite">
            {errors.times}
          </div>
        )}
      </div>

      <div className={styles.row}>
        <div style={{ flex: 1, minWidth: '180px' }}>
          <Field
            id="med-start"
            label={t('startDateLabel')}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div style={{ flex: 1, minWidth: '180px' }}>
          <Field
            id="med-end"
            label={t('endDateLabel')}
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            errorText={errors.endDate}
          />
        </div>
      </div>

      <Field
        id="med-instructions"
        label={t('instructionsLabel')}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        placeholder={t('instructionsPlaceholder')}
      />

      {serverError && (
        <div className={styles.errorText} role="alert" aria-live="polite">
          {serverError}
        </div>
      )}

      <div className={styles.row}>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? t('savingBtn') : t('saveElderBtn')}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t('cancelBtn')}
        </Button>
      </div>
    </form>
  );
}

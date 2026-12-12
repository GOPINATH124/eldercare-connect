import { useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { useLanguage } from '../../context/LanguageContext';
import styles from './VitalForm.module.css';

const UNITS = {
  bp: 'mmHg',
  sugar: 'mg/dL',
  pulse: 'bpm',
  weight: 'kg',
  temperature: 'C',
};

function nowLocalInput() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function VitalForm({ elderId, onSaved }) {
  const { t } = useLanguage();

  const [type, setType] = useState('bp');
  const [value, setValue] = useState('');
  const [value2, setValue2] = useState('');
  const [recordedAt, setRecordedAt] = useState(nowLocalInput);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const unit = UNITS[type];

  const validate = () => {
    const errs = {};
    const v1 = Number(value);
    if (!value || isNaN(v1) || v1 <= 0) {
      errs.value = t('errVitalPositive');
    }
    if (type === 'bp') {
      const v2 = Number(value2);
      if (!value2 || isNaN(v2) || v2 <= 0) {
        errs.value2 = t('errVitalBpBoth');
      }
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
      type,
      value: Number(value),
      ...(type === 'bp' ? { value2: Number(value2) } : {}),
      unit,
      recordedAt: recordedAt ? new Date(recordedAt).toISOString() : undefined,
      notes: notes.trim(),
    };

    try {
      await apiRequest(`/elders/${elderId}/vitals`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setValue('');
      setValue2('');
      setNotes('');
      setRecordedAt(nowLocalInput());
      if (onSaved) onSaved();
    } catch (err) {
      setServerError(err.message || 'Could not record vital.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.row}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <label className={styles.label} htmlFor="vital-type">
            {t('vitalTypeLabel')}
          </label>
          <select
            id="vital-type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setErrors({});
            }}
            className={styles.select}
          >
            <option value="bp">{t('vitalBp')}</option>
            <option value="sugar">{t('vitalSugar')}</option>
            <option value="pulse">{t('vitalPulse')}</option>
            <option value="weight">{t('vitalWeight')}</option>
            <option value="temperature">{t('vitalTemp')}</option>
          </select>
        </div>
      </div>

      <div className={styles.row}>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <Field
            id="vital-val1"
            label={type === 'bp' ? t('bpUpperLabel') : t('valueLabel')}
            type="number"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            errorText={errors.value}
            rightAction={<span className={styles.unitTag}>{unit}</span>}
          />
        </div>

        {type === 'bp' && (
          <div style={{ flex: 1, minWidth: '140px' }}>
            <Field
              id="vital-val2"
              label={t('bpLowerLabel')}
              type="number"
              value={value2}
              onChange={(e) => setValue2(e.target.value)}
              errorText={errors.value2}
              rightAction={<span className={styles.unitTag}>{unit}</span>}
            />
          </div>
        )}
      </div>

      <div className={styles.row}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <Field
            id="vital-time"
            label={t('recordedAtLabel')}
            type="datetime-local"
            value={recordedAt}
            onChange={(e) => setRecordedAt(e.target.value)}
          />
        </div>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <Field
            id="vital-notes"
            label={t('taskNotesLabel')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      </div>

      {serverError && (
        <div className={styles.errorText} role="alert" aria-live="polite">
          {serverError}
        </div>
      )}

      <div>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? t('savingBtn') : t('saveBtn')}
        </Button>
      </div>
    </form>
  );
}

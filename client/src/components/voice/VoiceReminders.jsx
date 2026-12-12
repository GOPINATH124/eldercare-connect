import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { LedgerTable } from '../ui/LedgerTable';
import { useLanguage } from '../../context/LanguageContext';
import styles from './VoiceReminders.module.css';

const RESULT_LABELS = {
  confirmed_keypad: '✓ Confirmed by keypad',
  confirmed_speech: '✓ Confirmed by voice',
  confirmed_default: '✓ Confirmed',
  not_yet: '○ Not yet',
  no_input: '✕ No answer / unclear',
  failed: '✕ Failed',
  pending: '○ Pending',
};

function formatCallResult(call) {
  if (call.result === 'confirmed') {
    if (call.method === 'speech') return RESULT_LABELS.confirmed_speech;
    if (call.method === 'keypad') return RESULT_LABELS.confirmed_keypad;
    return RESULT_LABELS.confirmed_default;
  }
  if (call.status === 'no_answer' || call.status === 'busy') {
    return RESULT_LABELS.no_input;
  }
  if (call.status === 'failed') return RESULT_LABELS.failed;
  return RESULT_LABELS[call.result] || call.result;
}

export function VoiceReminders({ elder, onUpdated }) {
  const { t } = useLanguage();
  const vr = elder.voiceReminders || {};

  const [voiceEnabledOnServer, setVoiceEnabledOnServer] = useState(true);
  const [calls, setCalls] = useState([]);
  const [maskedPhone, setMaskedPhone] = useState(elder.phone || '');
  const [editingPhone, setEditingPhone] = useState(!elder.phone);
  const [phoneDigits, setPhoneDigits] = useState('');
  const [language, setLanguage] = useState(vr.language || 'ta-IN');
  const [sayMedicineNames, setSayMedicineNames] = useState(
    Boolean(vr.sayMedicineNames)
  );
  const [consentGiven, setConsentGiven] = useState(Boolean(vr.consentGiven));
  const [enabled, setEnabled] = useState(Boolean(vr.enabled));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [testMsg, setTestMsg] = useState('');
  const [testCooldown, setTestCooldown] = useState(0);

  const loadCalls = useCallback(async () => {
    try {
      const res = await apiRequest(`/elders/${elder._id}/voice-calls`);
      setVoiceEnabledOnServer(Boolean(res.data.voiceEnabled));
      setCalls(res.data.calls || []);
      if (res.data.phone) setMaskedPhone(res.data.phone);
    } catch {
      // Ignore background fetch error
    }
  }, [elder._id]);

  useEffect(() => {
    loadCalls();
  }, [loadCalls]);

  useEffect(() => {
    if (testCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setTestCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [testCooldown]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');

    const payload = {
      enabled: consentGiven ? enabled : false,
      language,
      sayMedicineNames,
      consentGiven,
    };

    if (editingPhone) {
      const clean = phoneDigits.trim();
      if (!/^\d{10}$/.test(clean)) {
        setError(t('errPhone10'));
        return;
      }
      payload.phone = `+91${clean}`;
    }

    setSaving(true);
    try {
      const res = await apiRequest(`/elders/${elder._id}/voice-settings`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setMaskedPhone(res.data.phone);
      setEditingPhone(false);
      setPhoneDigits('');
      setSavedMsg('Voice reminder settings saved.');
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err.message || 'Could not save voice settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestCall = async () => {
    setError('');
    setTestMsg('');
    try {
      await apiRequest(`/elders/${elder._id}/voice-test`, { method: 'POST' });
      setTestMsg(t('callingNowMsg'));
      setTestCooldown(60);
      await loadCalls();
    } catch (err) {
      setError(err.message || 'Could not place test call.');
    }
  };

  return (
    <div className={styles.wrap}>
      {!voiceEnabledOnServer && (
        <div className={styles.notice} role="status">
          {t('voiceNotSetup')}
        </div>
      )}

      <form className={styles.form} onSubmit={handleSave} noValidate>
        {maskedPhone && !editingPhone ? (
          <div className={styles.row}>
            <span>
              <strong>Phone:</strong> {maskedPhone}
            </span>
            <Button
              variant="secondary"
              onClick={() => setEditingPhone(true)}
            >
              {t('changeNumberBtn')}
            </Button>
          </div>
        ) : (
          <Field
            id="vr-phone"
            label={t('voicePhoneLabel')}
            type="tel"
            value={phoneDigits}
            onChange={(e) => setPhoneDigits(e.target.value)}
            placeholder="9876543210"
            helperText="Saved as +91XXXXXXXXXX"
          />
        )}

        <div>
          <label
            htmlFor="vr-lang"
            style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}
          >
            {t('voiceLangLabel')}
          </label>
          <select
            id="vr-lang"
            className={styles.select}
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="ta-IN">{t('voiceLangTamil')}</option>
            <option value="en-IN">{t('voiceLangEnglish')}</option>
          </select>
        </div>

        <label className={styles.checkLabel}>
          <input
            type="checkbox"
            className={styles.checkBox}
            checked={sayMedicineNames}
            onChange={(e) => setSayMedicineNames(e.target.checked)}
          />
          <span>
            <span>{t('sayMedNamesLabel')}</span>
            <span className={styles.helper} style={{ display: 'block' }}>
              {t('sayMedNamesHelper')}
            </span>
          </span>
        </label>

        <label className={styles.checkLabel}>
          <input
            type="checkbox"
            className={styles.checkBox}
            checked={consentGiven}
            onChange={(e) => {
              const checked = e.target.checked;
              setConsentGiven(checked);
              if (!checked) setEnabled(false);
            }}
          />
          <span>
            {t('consentCheckbox')} <strong>{elder.name}</strong>{' '}
            {t('consentCheckboxEnd')}
            {vr.consentGiven && vr.consentAt && (
              <span className={styles.helper} style={{ display: 'block' }}>
                {t('consentRecordedBy')} {vr.consentBy?.name || 'Family'} on{' '}
                {new Date(vr.consentAt).toLocaleDateString('en-IN')}
              </span>
            )}
          </span>
        </label>

        <label className={styles.checkLabel}>
          <input
            type="checkbox"
            className={styles.checkBox}
            checked={enabled}
            disabled={!consentGiven}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <span>{t('callEnabledLabel')}</span>
        </label>

        {error && (
          <p className={styles.errorText} role="alert" aria-live="polite">
            {error}
          </p>
        )}
        {savedMsg && (
          <p className={styles.successText} role="status">
            {savedMsg}
          </p>
        )}
        {testMsg && (
          <p className={styles.successText} role="status">
            {testMsg}
          </p>
        )}

        <div className={styles.row}>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? t('savingBtn') : t('saveBtn')}
          </Button>
          <Button
            variant="secondary"
            disabled={!voiceEnabledOnServer || !maskedPhone || testCooldown > 0}
            onClick={handleTestCall}
          >
            {testCooldown > 0
              ? `${t('sendTestCallBtn')} (${testCooldown}s)`
              : t('sendTestCallBtn')}
          </Button>
        </div>
      </form>

      <div>
        <h3 style={{ fontSize: 'var(--text-base)', marginBottom: '8px' }}>
          {t('recentCallsTitle')}
        </h3>
        {calls.length === 0 ? (
          <p className={styles.helper}>{t('noCallsYet')}</p>
        ) : (
          <LedgerTable
            columns={[
              { key: 'time', label: 'Time' },
              { key: 'attempt', label: 'Attempt' },
              { key: 'result', label: 'Result' },
            ]}
            rows={calls.map((c) => ({
              id: c._id,
              time: new Date(c.createdAt).toLocaleString('en-IN', {
                dateStyle: 'short',
                timeStyle: 'short',
              }),
              attempt: `#${c.attempt}`,
              result: formatCallResult(c),
            }))}
          />
        )}
      </div>
    </div>
  );
}

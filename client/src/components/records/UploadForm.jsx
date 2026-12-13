import { useState } from 'react';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { useLanguage } from '../../context/LanguageContext';
import styles from './Records.module.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const MAX_BYTES = 10 * 1024 * 1024;

export function UploadForm({ elderId, onUploaded, onCancel }) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('prescription');
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError(t('errDocTitle'));
      return;
    }
    if (!file) {
      setError(t('errDocFile'));
      return;
    }
    const allowedTypes = ['application/pdf', 'text/plain'];
    const isTxtExt = file.name.toLowerCase().endsWith('.txt');
    const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
    if (!allowedTypes.includes(file.type) && !isTxtExt && !isPdfExt) {
      setError(t('errDocFile'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(t('errDocSize'));
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('type', type);
    formData.append('file', file);

    const token = localStorage.getItem('token');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/elders/${elderId}/documents`);
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    setUploading(true);
    setProgress(0);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        setProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && res.success) {
          onUploaded();
        } else {
          setError(res.message || 'Upload failed.');
        }
      } catch {
        setError('Upload failed.');
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setError('Network error during upload.');
    };

    xhr.send(formData);
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Field
        id="doc-title"
        label={t('docTitleLabel')}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />

      <div>
        <label
          htmlFor="doc-type"
          style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}
        >
          {t('docTypeLabel')}
        </label>
        <select
          id="doc-type"
          className={styles.select}
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="prescription">{t('typePrescription')}</option>
          <option value="lab_report">{t('typeLabReport')}</option>
          <option value="discharge_summary">{t('typeDischarge')}</option>
          <option value="guideline">{t('typeGuideline')}</option>
          <option value="other">{t('typeOther')}</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="doc-file"
          style={{ display: 'block', fontWeight: 600, marginBottom: '4px' }}
        >
          {t('docFileLabel')}
        </label>
        <input
          id="doc-file"
          type="file"
          accept=".pdf,.txt,application/pdf,text/plain"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
      </div>

      {uploading && (
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="Upload progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      )}

      <p className={styles.privacyNote}>{t('uploadPrivacyNote')}</p>

      {error && (
        <p className={styles.errorText} role="alert" aria-live="polite">
          {error}
        </p>
      )}

      <div style={{ display: 'flex', gap: '12px' }}>
        <Button type="submit" variant="primary" disabled={uploading}>
          {uploading ? `${progress}%` : t('uploadRecordBtn')}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={uploading}>
          {t('cancelBtn')}
        </Button>
      </div>
    </form>
  );
}

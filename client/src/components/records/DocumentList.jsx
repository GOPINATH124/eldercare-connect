import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Button } from '../ui/Button';
import { LedgerTable } from '../ui/LedgerTable';
import { UploadForm } from './UploadForm';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './Records.module.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentList({ elderId, readOnly = false, onReadyCountChange }) {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [deletingDoc, setDeletingDoc] = useState(null);
  const [actionError, setActionError] = useState('');

  const canUpload =
    !readOnly && user && ['family', 'doctor', 'admin'].includes(user.role);

  const loadDocuments = useCallback(async () => {
    setError('');
    try {
      const res = await apiRequest(`/elders/${elderId}/documents`);
      const list = res.data.documents || [];
      setDocuments(list);
      if (onReadyCountChange) {
        onReadyCountChange(list.filter((d) => d.status === 'ready').length);
      }
    } catch (err) {
      setError(err.message || 'Could not load records.');
    } finally {
      setLoading(false);
    }
  }, [elderId, onReadyCountChange]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Poll every 3 seconds while any document is processing
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing');
    if (!hasProcessing) return undefined;

    const timer = setInterval(() => {
      loadDocuments();
    }, 3000);

    return () => clearInterval(timer);
  }, [documents, loadDocuments]);

  const handleOpenFile = async (doc) => {
    setActionError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_BASE}/documents/${doc._id}/file`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new Error('Could not open document file.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName || `${doc.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err.message || 'Could not open file.');
    }
  };

  const handleDelete = async () => {
    if (!deletingDoc) return;
    setActionError('');
    try {
      await apiRequest(`/documents/${deletingDoc._id}`, { method: 'DELETE' });
      setDeletingDoc(null);
      await loadDocuments();
    } catch (err) {
      setActionError(err.message || 'Could not delete document.');
      setDeletingDoc(null);
    }
  };

  if (loading) return <p>Loading records...</p>;

  if (error) {
    return (
      <div>
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadDocuments}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const typeLabelMap = {
    prescription: t('typePrescription'),
    lab_report: t('typeLabReport'),
    discharge_summary: t('typeDischarge'),
    guideline: t('typeGuideline'),
    other: t('typeOther'),
  };

  const statusLabelMap = {
    processing: t('statusProcessing'),
    ready: t('statusReady'),
    failed: t('statusFailed'),
  };

  return (
    <div className={styles.wrap}>
      {canUpload && !showUpload && (
        <div>
          <Button variant="primary" onClick={() => setShowUpload(true)}>
            {t('uploadRecordBtn')}
          </Button>
        </div>
      )}

      {canUpload && showUpload && (
        <UploadForm
          elderId={elderId}
          onUploaded={() => {
            setShowUpload(false);
            loadDocuments();
          }}
          onCancel={() => setShowUpload(false)}
        />
      )}

      {actionError && (
        <p className={styles.errorText} role="alert" aria-live="polite">
          {actionError}
        </p>
      )}

      {documents.length === 0 ? (
        <p>{t('emptyRecords')}</p>
      ) : (
        <LedgerTable
          columns={[
            { key: 'title', label: t('docTitleLabel') },
            { key: 'type', label: t('docTypeLabel') },
            { key: 'uploadedBy', label: 'Uploaded by' },
            { key: 'date', label: 'Date' },
            { key: 'size', label: 'Size' },
            { key: 'status', label: 'Status' },
            { key: 'actions', label: '' },
          ]}
          rows={documents.map((doc) => {
            const uploaderId = doc.uploadedBy?._id || doc.uploadedBy;
            const canDelete =
              !readOnly &&
              user &&
              (user.role === 'admin' ||
                user.role === 'family' ||
                (user.role === 'doctor' && uploaderId === user.id));

            return {
              id: doc._id,
              title: (
                <div>
                  <div>{doc.title}</div>
                  {doc.status === 'failed' && doc.errorMessage && (
                    <div style={{ fontSize: '13px', color: 'var(--kumkum)' }}>
                      {doc.errorMessage}
                    </div>
                  )}
                </div>
              ),
              type: typeLabelMap[doc.type] || doc.type,
              uploadedBy: doc.uploadedBy?.name || 'User',
              date: new Date(doc.createdAt).toLocaleDateString('en-IN'),
              size: formatBytes(doc.sizeBytes),
              status: statusLabelMap[doc.status] || doc.status,
              actions: (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {doc.status !== 'failed' && (
                    <button
                      type="button"
                      className={styles.inlineBtn}
                      onClick={() => handleOpenFile(doc)}
                    >
                      {t('openLink')}
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className={`${styles.inlineBtn} ${styles.inlineDanger}`}
                      onClick={() => setDeletingDoc(doc)}
                    >
                      {t('removeItemBtn')}
                    </button>
                  )}
                </div>
              ),
            };
          })}
        />
      )}

      {deletingDoc && (
        <div className={styles.dialogBackdrop}>
          <div className={styles.dialog} role="dialog" aria-modal="true">
            <h2>{t('deleteRecordTitle')}</h2>
            <p>
              {t('deleteRecordConfirm')} <strong>{deletingDoc.title}</strong>?
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <Button variant="danger" onClick={handleDelete}>
                {t('deleteConfirmBtn')}
              </Button>
              <Button variant="secondary" onClick={() => setDeletingDoc(null)}>
                {t('cancelBtn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

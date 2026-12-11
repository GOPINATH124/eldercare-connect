import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { LedgerTable } from '../../components/ui/LedgerTable';
import { useLanguage } from '../../context/LanguageContext';
import styles from './ElderPages.module.css';

export function Elders() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [elders, setElders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadElders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/elders');
      setElders(res.data.elders || []);
    } catch (err) {
      setError(err.message || 'Could not load elders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadElders();
  }, [loadElders]);

  if (loading) {
    return <p>Loading elders...</p>;
  }

  if (error) {
    return (
      <div className={styles.errorBox} role="alert" aria-live="polite">
        <p className={styles.errorText}>{error}</p>
        <Button variant="secondary" onClick={loadElders}>
          {t('tryAgainBtn')}
        </Button>
      </div>
    );
  }

  const columns = [
    { key: 'name', label: t('nameLabel') },
    { key: 'age', label: t('ageLabel') },
    { key: 'address', label: t('addressCol') },
    { key: 'caregivers', label: t('caregiversCount') },
    { key: 'action', label: '' },
  ];

  const rows = elders.map((elder) => ({
    id: elder._id,
    name: elder.name,
    age: elder.age,
    address: elder.address || '—',
    caregivers: elder.caregivers ? elder.caregivers.length : 0,
    action: (
      <Link to={`/family/elders/${elder._id}`} className={styles.openLink}>
        {t('openLink')}
      </Link>
    ),
  }));

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <h1 className={styles.pageTitle}>{t('eldersTitle')}</h1>
        <Button variant="primary" onClick={() => navigate('/family/elders/new')}>
          {t('addElderBtn')}
        </Button>
      </div>

      {elders.length === 0 ? (
        <div className={styles.sectionBox}>
          <p>{t('emptyElders')}</p>
        </div>
      ) : (
        <LedgerTable columns={columns} rows={rows} />
      )}
    </div>
  );
}

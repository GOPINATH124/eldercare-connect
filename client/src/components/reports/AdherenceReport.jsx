import { useState } from 'react';
import { apiRequest } from '../../api/client';
import { DaySheet } from '../ui/DaySheet';
import { Button } from '../ui/Button';
import { LedgerTable } from '../ui/LedgerTable';
import { PillGrid } from '../ui/PillGrid';
import { useLanguage } from '../../context/LanguageContext';
import styles from './AdherenceReport.module.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function AdherenceReport({ elderId }) {
  const { language: appLang, t } = useLanguage();
  const [days, setDays] = useState(30);
  const [reportLang, setReportLang] = useState(appLang);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const handlePreview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(
        `/elders/${elderId}/reports/adherence?days=${days}&language=${reportLang}`
      );
      setReport(res.data);
    } catch (err) {
      if (err.status === 429) setError(t('reportRateLimit'));
      else setError(err.message || 'Could not prepare report.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${API_BASE}/elders/${elderId}/reports/adherence.pdf?days=${days}&language=${reportLang}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      if (res.status === 429) {
        throw new Error(t('reportRateLimit'));
      }
      if (!res.ok) {
        throw new Error('Could not download PDF report.');
      }

      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename = match ? match[1] : `eldercare-adherence-${days}d.pdf`;

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Could not download PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    appLang === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const gridRows = (report?.dailyGrid || []).map((d) => ({
    day: d.label,
    slots: {
      morning: d.morning === 'none' ? 'pending' : d.morning,
      noon: d.afternoon === 'none' ? 'pending' : d.afternoon,
      evening: d.evening === 'none' ? 'pending' : d.evening,
      night: d.night === 'none' ? 'pending' : d.night,
    },
  }));

  return (
    <div className={styles.wrap}>
      <div className={styles.controls}>
        <label htmlFor={`rep-days-${elderId}`} style={{ fontWeight: 600 }}>
          Period:
        </label>
        <select
          id={`rep-days-${elderId}`}
          className={styles.select}
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>{t('reportDays7')}</option>
          <option value={30}>{t('reportDays30')}</option>
          <option value={90}>{t('reportDays90')}</option>
        </select>

        <label htmlFor={`rep-lang-${elderId}`} style={{ fontWeight: 600 }}>
          Language:
        </label>
        <select
          id={`rep-lang-${elderId}`}
          className={styles.select}
          value={reportLang}
          onChange={(e) => setReportLang(e.target.value)}
        >
          <option value="en">English</option>
          <option value="ta">தமிழ்</option>
        </select>

        <Button variant="secondary" onClick={handlePreview} disabled={loading}>
          {loading ? t('preparingReport') : t('previewBtn')}
        </Button>

        <Button variant="primary" onClick={handleDownloadPdf} disabled={downloading}>
          {downloading ? t('preparingReport') : t('downloadPdfBtn')}
        </Button>
      </div>

      <p className={styles.note}>{t('reportPrivacyNote')}</p>
      <p className={styles.note}>{t('reportDisclaimer')}</p>

      {error && (
        <div role="alert" aria-live="polite">
          <p className={styles.errorText}>{error}</p>
          <Button variant="secondary" onClick={handlePreview}>
            {t('tryAgainBtn')}
          </Button>
        </div>
      )}

      {report && (
        <DaySheet
          dateNumeral={dateNumeral}
          weekday={weekday}
          meta={`Report ID ${report.reportId}`}
        >
          <div className={styles.wrap}>
            {report.overall.percentage === null ? (
              <p>{t('emptyReportDoses')}</p>
            ) : (
              <>
                <p className={styles.headline}>
                  {report.overall.taken} of{' '}
                  {report.overall.taken + report.overall.missed} doses taken in
                  the last {report.period.days} days, {report.overall.percentage}%
                </p>

                {report.perMedicine.length > 0 && (
                  <LedgerTable
                    columns={[
                      { key: 'name', label: t('medNameLabel') },
                      { key: 'dosage', label: t('dosageLabel') },
                      { key: 'taken', label: 'Taken' },
                      { key: 'missed', label: 'Missed' },
                      { key: 'pct', label: 'Adherence' },
                    ]}
                    rows={report.perMedicine.map((m, i) => ({
                      id: i,
                      name: m.name,
                      dosage: m.dosage,
                      taken: m.taken,
                      missed: m.missed,
                      pct: m.percentage !== null ? `${m.percentage}%` : '—',
                    }))}
                  />
                )}

                <LedgerTable
                  columns={[
                    { key: 'part', label: 'Part of day' },
                    { key: 'taken', label: 'Taken' },
                    { key: 'missed', label: 'Missed' },
                  ]}
                  rows={['morning', 'afternoon', 'evening', 'night'].map((p) => ({
                    id: p,
                    part: p,
                    taken: report.byPartOfDay[p]?.taken ?? 0,
                    missed: report.byPartOfDay[p]?.missed ?? 0,
                  }))}
                />

                {gridRows.length > 0 && (
                  <PillGrid data={gridRows} language={reportLang} />
                )}
              </>
            )}
          </div>
        </DaySheet>
      )}
    </div>
  );
}

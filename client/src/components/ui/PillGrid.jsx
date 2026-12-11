import { DoseMark } from './DoseMark';
import styles from './PillGrid.module.css';

const PART_LABELS = {
  en: [
    { key: 'morning', label: 'Morning' },
    { key: 'noon', label: 'Noon' },
    { key: 'evening', label: 'Evening' },
    { key: 'night', label: 'Night' },
  ],
  ta: [
    { key: 'morning', label: 'காலை' },
    { key: 'noon', label: 'மதியம்' },
    { key: 'evening', label: 'மாலை' },
    { key: 'night', label: 'இரவு' },
  ],
};

export function PillGrid({ data = [], language = 'en' }) {
  const parts = PART_LABELS[language] || PART_LABELS.en;
  const dayHeader = language === 'ta' ? 'நாள்' : 'Day';

  return (
    <div className={styles.gridWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.th} style={{ textAlign: 'left', paddingLeft: '12px' }}>
              {dayHeader}
            </th>
            {parts.map((part) => (
              <th key={part.key} className={styles.th}>
                {part.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.day}>
              <td className={`${styles.td} ${styles.dayCell}`}>{row.day}</td>
              {parts.map((part) => (
                <td key={part.key} className={styles.td}>
                  <DoseMark
                    status={row.slots?.[part.key] || 'pending'}
                    language={language}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import styles from './DoseMark.module.css';

const STATUS_LABELS = {
  en: {
    taken: 'Taken',
    pending: 'Pending',
    due_soon: 'Due soon',
    missed: 'Missed',
  },
  ta: {
    taken: 'எடுத்தது',
    pending: 'நிலுவை',
    due_soon: 'விரைவில்',
    missed: 'தவறியது',
  },
};

const SYMBOLS = {
  taken: '✓',
  pending: '',
  due_soon: '•',
  missed: '✕',
};

export function DoseMark({
  status = 'pending',
  language = 'en',
  showLabel = false,
}) {
  const safeStatus = STATUS_LABELS.en[status] ? status : 'pending';
  const labelText = STATUS_LABELS[language]?.[safeStatus] || STATUS_LABELS.en[safeStatus];

  return (
    <span className={styles.wrapper} title={labelText}>
      <span
        className={`${styles.mark} ${styles[safeStatus]}`}
        role="img"
        aria-label={labelText}
      >
        {SYMBOLS[safeStatus]}
      </span>
      {showLabel && <span className={styles.label}>{labelText}</span>}
    </span>
  );
}

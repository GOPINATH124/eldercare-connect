import styles from './AlertBanner.module.css';

const SEVERITY_PREFIX = {
  high: '▲ Urgent',
  medium: '● Attention',
  info: 'ℹ Notice',
};

export function AlertBanner({
  severity = 'high',
  title,
  message,
  onDismiss,
  dismissLabel = 'Dismiss',
}) {
  return (
    <div
      className={`${styles.banner} ${styles[severity] || styles.high}`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.content}>
        <span className={styles.badge}>
          {title || SEVERITY_PREFIX[severity] || SEVERITY_PREFIX.info}
        </span>
        <span className={styles.message}>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" className={styles.dismiss} onClick={onDismiss}>
          {dismissLabel}
        </button>
      )}
    </div>
  );
}

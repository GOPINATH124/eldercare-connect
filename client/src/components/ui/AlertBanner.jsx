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
  meta,
  actions,
  onDismiss,
  dismissLabel = 'Dismiss',
  ariaLive = 'polite',
}) {
  return (
    <div
      className={`${styles.banner} ${styles[severity] || styles.high}`}
      role={ariaLive === 'assertive' ? 'alert' : 'status'}
      aria-live={ariaLive}
    >
      <div className={styles.content}>
        <span className={styles.badge}>
          {title || SEVERITY_PREFIX[severity] || SEVERITY_PREFIX.info}
        </span>
        <span className={styles.message}>{message}</span>
        {meta && (
          <span style={{ fontSize: '14px', color: 'var(--ink-soft)' }}>
            {meta}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {actions}
        {onDismiss && (
          <button type="button" className={styles.dismiss} onClick={onDismiss}>
            {dismissLabel}
          </button>
        )}
      </div>
    </div>
  );
}

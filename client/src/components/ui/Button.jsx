import styles from './Button.module.css';

export function Button({
  variant = 'primary',
  type = 'button',
  disabled = false,
  onClick,
  children,
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${styles.btn} ${styles[variant] || styles.primary}`}
    >
      {children}
    </button>
  );
}

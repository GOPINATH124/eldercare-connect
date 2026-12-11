import styles from './Field.module.css';

export function Field({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  helperText,
  errorText,
  autoComplete,
  rightAction,
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.inputWrap}>
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(errorText)}
          className={`${styles.input} ${errorText ? styles.inputError : ''}`}
        />
        {rightAction}
      </div>
      {helperText && !errorText && (
        <span className={styles.helper}>{helperText}</span>
      )}
      {errorText && (
        <span className={styles.error} role="alert" aria-live="polite">
          {errorText}
        </span>
      )}
    </div>
  );
}

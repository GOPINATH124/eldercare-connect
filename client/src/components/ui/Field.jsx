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
}) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-invalid={Boolean(errorText)}
        className={`${styles.input} ${errorText ? styles.inputError : ''}`}
      />
      {helperText && !errorText && (
        <span className={styles.helper}>{helperText}</span>
      )}
      {errorText && (
        <span className={styles.error} role="alert">
          {errorText}
        </span>
      )}
    </div>
  );
}

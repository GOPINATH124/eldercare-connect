import styles from './LanguageToggle.module.css';

export function LanguageToggle({ language = 'en', onChange }) {
  return (
    <div className={styles.toggle} role="group" aria-label="Language">
      <button
        type="button"
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        className={`${styles.option} ${language === 'en' ? styles.active : ''}`}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => onChange('ta')}
        aria-pressed={language === 'ta'}
        className={`${styles.option} ${language === 'ta' ? styles.active : ''}`}
      >
        தமிழ்
      </button>
    </div>
  );
}

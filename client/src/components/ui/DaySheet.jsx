
import styles from './DaySheet.module.css';

export function DaySheet({ dateNumeral, weekday, meta, children }) {
  return (
    <section className={styles.sheet}>
      <div className={styles.korvaiLine} aria-hidden="true" />
      <div className={styles.inner}>
        <header className={styles.header}>
          <div className={styles.dateBlock}>
            <span className={styles.dateNumeral}>{dateNumeral}</span>
            <span className={styles.weekday}>{weekday}</span>
          </div>
          {meta && <span className={styles.meta}>{meta}</span>}
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </section>
  );
}

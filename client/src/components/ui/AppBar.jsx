import styles from './AppBar.module.css';

export function AppBar({ title = 'ElderCare Connect', children }) {
  return (
    <header className={styles.appBar}>
      <div className={styles.inner}>
        <span className={styles.brand}>{title}</span>
        {children && <div className={styles.right}>{children}</div>}
      </div>
    </header>
  );
}

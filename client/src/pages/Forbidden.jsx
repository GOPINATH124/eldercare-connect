import { useNavigate } from 'react-router-dom';
import { AppBar } from '../components/ui/AppBar';
import { DaySheet } from '../components/ui/DaySheet';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import styles from './SystemPage.module.css';

export function Forbidden() {
  const { user, roleHome } = useAuth();
  const navigate = useNavigate();

  return (
    <div className={styles.shell}>
      <AppBar title="ElderCare Connect" />
      <main className={styles.page}>
        <div className={styles.container}>
          <DaySheet dateNumeral="403" weekday="Access restricted">
            <h1 className={styles.title}>Your account cannot open this page</h1>
            <p className={styles.desc}>
              This section belongs to another care role. Return to your own dashboard to continue.
            </p>
            <Button
              variant="primary"
              onClick={() => navigate(user ? roleHome(user.role) : '/login', { replace: true })}
            >
              Go to my dashboard
            </Button>
          </DaySheet>
        </div>
      </main>
    </div>
  );
}

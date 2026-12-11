import { useNavigate } from 'react-router-dom';
import { AppBar } from '../components/ui/AppBar';
import { DaySheet } from '../components/ui/DaySheet';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import styles from './SystemPage.module.css';

export function NotFound() {
  const { user, roleHome } = useAuth();
  const navigate = useNavigate();

  return (
    <div className={styles.shell}>
      <AppBar title="ElderCare Connect" />
      <main className={styles.page}>
        <div className={styles.container}>
          <DaySheet dateNumeral="404" weekday="Page not found">
            <h1 className={styles.title}>This page does not exist</h1>
            <p className={styles.desc}>
              Check the web address or return to your home screen.
            </p>
            <Button
              variant="primary"
              onClick={() => navigate(user ? roleHome(user.role) : '/login', { replace: true })}
            >
              {user ? 'Go to my dashboard' : 'Go to log in'}
            </Button>
          </DaySheet>
        </div>
      </main>
    </div>
  );
}

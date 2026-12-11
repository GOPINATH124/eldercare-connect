import { NavLink, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../ui/LanguageToggle';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import styles from './AppShell.module.css';

const NAV_LINKS = {
  family: [
    { to: '/family', label: 'Today', end: true },
    { to: '/family/elders', label: 'Elders', end: false },
  ],
  caregiver: [{ to: '/caregiver', label: 'My tasks', end: true }],
  doctor: [
    { to: '/doctor', label: 'Appointments', end: true },
    { to: '/doctor/patients', label: 'Patients', end: false },
  ],
  admin: [
    { to: '/admin', label: 'Overview', end: true },
    { to: '/admin/users', label: 'Users', end: false },
  ],
};

const ROLE_LABELS = {
  family: 'Family member',
  caregiver: 'Caregiver',
  doctor: 'Doctor',
  admin: 'Admin',
};

export function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { language, setLanguage } = useLanguage();
  const navigate = useNavigate();

  const links = NAV_LINKS[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className={styles.shell}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <span className={styles.brand}>ElderCare Connect</span>
          <div className={styles.headerRight}>
            <span className={styles.userMeta}>
              {user?.name} ({ROLE_LABELS[user?.role] || user?.role})
            </span>
            <LanguageToggle language={language} onChange={setLanguage} />
            <button
              type="button"
              onClick={handleLogout}
              className={styles.logoutBtn}
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className={styles.body}>
        <nav className={styles.nav} aria-label="Main navigation">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <main id="main-content" className={styles.main}>
          <div className={styles.mainInner}>{children}</div>
        </main>
      </div>
    </div>
  );
}

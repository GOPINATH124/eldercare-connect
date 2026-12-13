import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LanguageToggle } from '../ui/LanguageToggle';
import { AlertBanner } from '../ui/AlertBanner';
import { SosBar } from '../sos/SosBar';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSocket } from '../../context/SocketContext';
import { useAlerts } from '../../context/AlertContext';
import styles from './AppShell.module.css';

const NAV_LINKS = {
  family: [
    { to: '/family', label: 'Today', end: true },
    { to: '/family/elders', label: 'Elders', end: false },
  ],
  caregiver: [
    { to: '/caregiver', label: 'My tasks', end: true },
    { to: '/caregiver/messages', label: 'Messages', end: false, isMessages: true },
  ],
  doctor: [
    { to: '/doctor', label: 'Appointments', end: true },
    { to: '/doctor/patients', label: 'Patients', end: false },
    { to: '/doctor/messages', label: 'Messages', end: false, isMessages: true },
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
  const { language, setLanguage, t } = useLanguage();
  const socketCtx = useSocket();
  const alertCtx = useAlerts();
  const navigate = useNavigate();

  const links = NAV_LINKS[user?.role] || [];
  const connected = Boolean(socketCtx?.connected);
  const hasNewMessage = Boolean(socketCtx?.hasNewMessage);
  const alerts = alertCtx?.alerts || [];
  const approvalBanner = alertCtx?.approvalBanner || null;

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
          <span className={styles.brand}>{t('appTitle')}</span>
          <div className={styles.headerRight}>
            <span className={styles.connStatus} aria-live="polite">
              {connected ? t('liveStatus') : t('reconnectingStatus')}
            </span>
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
              <span>{item.label}</span>
              {item.isMessages && hasNewMessage && (
                <span
                  style={{
                    marginLeft: '6px',
                    fontSize: '12px',
                    padding: '1px 6px',
                    backgroundColor: 'var(--zari)',
                    color: 'var(--ink)',
                    fontWeight: 700,
                  }}
                >
                  {t('newMessageBadge')}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <main id="main-content" className={styles.main}>
          <div className={styles.mainInner}>
            {approvalBanner && (
              <div className={styles.globalAlerts}>
                <AlertBanner
                  severity="info"
                  ariaLive="polite"
                  title="ℹ Care assistant"
                  message={t('approvalBannerMsg')}
                  onDismiss={alertCtx.dismissApprovalBanner}
                  actions={
                    <Link
                      to={`/family/elders/${approvalBanner.elderId}#approvals-panel`}
                      className={styles.alertActionBtn}
                      style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
                    >
                      {t('openLink')}
                    </Link>
                  }
                />
              </div>
            )}
            {alerts.length > 0 && (
              <div className={styles.globalAlerts}>
                {alerts.map((alert) => {
                  const isSos = alert.type === 'sos';
                  const isUrgent = isSos || alert.type === 'missed_dose';
                  const elderName = alert.elder?.name ? `${alert.elder.name}: ` : '';
                  const timeStr = alert.createdAt
                    ? new Date(alert.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';

                  return (
                    <AlertBanner
                      key={alert._id}
                      ariaLive={isSos ? 'assertive' : 'polite'}
                      severity={isUrgent ? 'high' : 'medium'}
                      title={
                        alert.type === 'agent_notice'
                          ? t('careNoticeBanner')
                          : alert.type === 'voice_unconfirmed'
                          ? '● Voice reminder unconfirmed'
                          : isUrgent
                          ? `▲ ${alert.type.replace('_', ' ')}`
                          : `● ${alert.type.replace('_', ' ')}`
                      }
                      message={`${elderName}${alert.message}`}
                      meta={timeStr}
                      actions={
                        <>
                          {alert.status === 'open' && (
                            <button
                              type="button"
                              className={styles.alertActionBtn}
                              onClick={() => alertCtx.acknowledgeAlert(alert._id)}
                            >
                              {t('acknowledgeBtn')}
                            </button>
                          )}
                          {(!isSos || alert.status === 'acknowledged') && (
                            <button
                              type="button"
                              className={styles.alertActionBtn}
                              onClick={() => alertCtx.resolveAlert(alert._id)}
                            >
                              {t('resolveBtn')}
                            </button>
                          )}
                        </>
                      }
                    />
                  );
                })}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      <SosBar />
    </div>
  );
}

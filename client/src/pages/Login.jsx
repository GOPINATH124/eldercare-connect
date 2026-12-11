import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AppBar } from '../components/ui/AppBar';
import { DaySheet } from '../components/ui/DaySheet';
import { Field } from '../components/ui/Field';
import { Button } from '../components/ui/Button';
import { LanguageToggle } from '../components/ui/LanguageToggle';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import styles from './Auth.module.css';

export function Login() {
  const { user, loading: authLoading, login, roleHome } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  if (!authLoading && user) {
    return <Navigate to={roleHome(user.role)} replace />;
  }

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!email.trim() || !password) {
      setFormError(t('errLoginInvalid'));
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login(email.trim(), password);
      navigate(roleHome(loggedUser.role), { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setFormError(t('errLoginInvalid'));
      } else if (!err.status) {
        setFormError(t('errServerDown'));
      } else {
        setFormError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.shell}>
      <AppBar title={t('appTitle')}>
        <LanguageToggle language={language} onChange={setLanguage} />
      </AppBar>
      <main className={styles.page}>
        <div className={styles.container}>
          <DaySheet dateNumeral={dateNumeral} weekday={weekday}>
          <h1 className={styles.heading}>{t('loginHeading')}</h1>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <Field
              id="login-email"
              label={t('emailLabel')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('emailPlaceholder')}
              autoComplete="email"
            />

            <Field
              id="login-password"
              label={t('passwordLabel')}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('passwordPlaceholder')}
              autoComplete="current-password"
              rightAction={
                <button
                  type="button"
                  className={styles.toggleBtn}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                >
                  {showPassword ? t('hidePassword') : t('showPassword')}
                </button>
              }
            />

            {formError && (
              <div className={styles.formError} role="alert" aria-live="polite">
                {formError}
              </div>
            )}

            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? t('loggingInButton') : t('loginButton')}
              </Button>
              <p className={styles.switchRow}>
                {t('noAccountText')}{' '}
                <Link className={styles.link} to="/register">
                  {t('createAccountLink')}
                </Link>
              </p>
            </div>
          </form>
        </DaySheet>
        </div>
      </main>
    </div>
  );
}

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;

export function Register() {
  const { user, loading: authLoading, register, roleHome } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'family',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && user) {
    return <Navigate to={roleHome(user.role)} replace />;
  }

  const today = new Date();
  const dateNumeral = String(today.getDate());
  const weekday = today.toLocaleDateString(
    language === 'ta' ? 'ta-IN' : 'en-IN',
    { weekday: 'long' }
  );

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const validate = () => {
    const errs = {};
    if (!form.name.trim()) errs.name = t('errNameRequired');
    if (!EMAIL_REGEX.test(form.email.trim())) errs.email = t('errEmailInvalid');
    if (!PHONE_REGEX.test(form.phone.trim())) errs.phone = t('errPhoneInvalid');
    if (form.password.length < 8) errs.password = t('errPasswordLength');
    if (form.confirmPassword !== form.password) {
      errs.confirmPassword = t('errPasswordMatch');
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const createdUser = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        role: form.role,
      });
      navigate(roleHome(createdUser.role), { replace: true });
    } catch (err) {
      if (!err.status) {
        setServerError(t('errServerDown'));
      } else if (err.message && err.message.toLowerCase().includes('already')) {
        setServerError(t('errDuplicateEmail'));
      } else {
        setServerError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const roles = [
    { value: 'family', title: t('roleFamily'), desc: t('roleFamilyDesc') },
    { value: 'caregiver', title: t('roleCaregiver'), desc: t('roleCaregiverDesc') },
    { value: 'doctor', title: t('roleDoctor'), desc: t('roleDoctorDesc') },
  ];

  return (
    <div className={styles.shell}>
      <AppBar title={t('appTitle')}>
        <LanguageToggle language={language} onChange={setLanguage} />
      </AppBar>
      <main className={styles.page}>
        <div className={styles.container}>
          <DaySheet dateNumeral={dateNumeral} weekday={weekday}>
          <h1 className={styles.heading}>{t('registerHeading')}</h1>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <Field
              id="reg-name"
              label={t('nameLabel')}
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder={t('namePlaceholder')}
              errorText={fieldErrors.name}
              autoComplete="name"
            />

            <Field
              id="reg-email"
              label={t('emailLabel')}
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder={t('emailPlaceholder')}
              errorText={fieldErrors.email}
              autoComplete="email"
            />

            <Field
              id="reg-phone"
              label={t('phoneLabel')}
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder={t('phonePlaceholder')}
              helperText={t('phoneHelper')}
              errorText={fieldErrors.phone}
              autoComplete="tel"
            />

            <Field
              id="reg-password"
              label={t('passwordLabel')}
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
              placeholder={t('passwordPlaceholder')}
              helperText={t('passwordHelper')}
              errorText={fieldErrors.password}
              autoComplete="new-password"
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

            <Field
              id="reg-confirm-password"
              label={t('confirmPasswordLabel')}
              type={showPassword ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
              placeholder={t('confirmPasswordPlaceholder')}
              errorText={fieldErrors.confirmPassword}
              autoComplete="new-password"
            />

            <fieldset className={styles.roleFieldset}>
              <legend className={styles.roleLegend}>{t('roleLegend')}</legend>
              {roles.map((r) => (
                <label key={r.value} className={styles.roleOption}>
                  <input
                    type="radio"
                    name="role"
                    value={r.value}
                    checked={form.role === r.value}
                    onChange={(e) => updateField('role', e.target.value)}
                    className={styles.roleRadio}
                  />
                  <span>
                    <span className={styles.roleTitle}>{r.title}</span>
                    <span className={styles.roleDesc}>{r.desc}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            {serverError && (
              <div className={styles.formError} role="alert" aria-live="polite">
                {serverError}
              </div>
            )}

            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting ? t('registeringButton') : t('registerButton')}
              </Button>
              <p className={styles.switchRow}>
                {t('haveAccountText')}{' '}
                <Link className={styles.link} to="/login">
                  {t('loginLink')}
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

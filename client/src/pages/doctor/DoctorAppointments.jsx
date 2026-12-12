import { AppointmentList } from '../../components/appointments/AppointmentList';
import { useLanguage } from '../../context/LanguageContext';
import styles from '../Dashboard.module.css';

export function DoctorAppointments() {
  const { t } = useLanguage();

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>{t('appointmentsTitle')}</h1>
      <AppointmentList mode="doctor" />
    </div>
  );
}

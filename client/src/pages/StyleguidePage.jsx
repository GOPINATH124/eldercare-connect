import { useState } from 'react';
import { DaySheet } from '../components/ui/DaySheet';
import { DoseMark } from '../components/ui/DoseMark';
import { PillGrid } from '../components/ui/PillGrid';
import { Button } from '../components/ui/Button';
import { HoldToSendButton } from '../components/ui/HoldToSendButton';
import { Field } from '../components/ui/Field';
import { LedgerTable } from '../components/ui/LedgerTable';
import { AlertBanner } from '../components/ui/AlertBanner';
import { LanguageToggle } from '../components/ui/LanguageToggle';
import styles from './StyleguidePage.module.css';

const SAMPLE_WEEK_EN = [
  { day: 'Mon', slots: { morning: 'taken', noon: 'taken', evening: 'taken', night: 'taken' } },
  { day: 'Tue', slots: { morning: 'taken', noon: 'missed', evening: 'taken', night: 'taken' } },
  { day: 'Wed', slots: { morning: 'taken', noon: 'taken', evening: 'due_soon', night: 'pending' } },
  { day: 'Thu', slots: { morning: 'pending', noon: 'pending', evening: 'pending', night: 'pending' } },
  { day: 'Fri', slots: { morning: 'pending', noon: 'pending', evening: 'pending', night: 'pending' } },
  { day: 'Sat', slots: { morning: 'pending', noon: 'pending', evening: 'pending', night: 'pending' } },
  { day: 'Sun', slots: { morning: 'pending', noon: 'pending', evening: 'pending', night: 'pending' } },
];

const SAMPLE_WEEK_TA = [
  { day: 'திங்கள்', slots: SAMPLE_WEEK_EN[0].slots },
  { day: 'செவ்வாய்', slots: SAMPLE_WEEK_EN[1].slots },
  { day: 'புதன்', slots: SAMPLE_WEEK_EN[2].slots },
  { day: 'வியாழன்', slots: SAMPLE_WEEK_EN[3].slots },
  { day: 'வெள்ளி', slots: SAMPLE_WEEK_EN[4].slots },
  { day: 'சனி', slots: SAMPLE_WEEK_EN[5].slots },
  { day: 'ஞாயிறு', slots: SAMPLE_WEEK_EN[6].slots },
];

export function StyleguidePage() {
  const [language, setLanguage] = useState('en');
  const [nameInput, setNameInput] = useState('');
  const [sosConfirmed, setSosConfirmed] = useState(false);
  const [showBanner, setShowBanner] = useState(true);

  const isTa = language === 'ta';

  const ledgerColumns = [
    { key: 'time', label: isTa ? 'நேரம்' : 'Time' },
    { key: 'medicine', label: isTa ? 'மருந்து' : 'Medicine' },
    { key: 'dose', label: isTa ? 'அளவு' : 'Dose' },
    { key: 'status', label: isTa ? 'நிலை' : 'Status' },
  ];

  const ledgerRows = [
    {
      id: '1',
      time: '08:00',
      medicine: 'Metformin 500mg',
      dose: isTa ? '1 மாத்திரை' : '1 tablet',
      status: <DoseMark status="taken" language={language} showLabel />,
    },
    {
      id: '2',
      time: '13:00',
      medicine: 'Calcium 500mg',
      dose: isTa ? '1 மாத்திரை' : '1 tablet',
      status: <DoseMark status="due_soon" language={language} showLabel />,
    },
    {
      id: '3',
      time: '20:00',
      medicine: 'Amlodipine 5mg',
      dose: isTa ? '1 மாத்திரை' : '1 tablet',
      status: <DoseMark status="pending" language={language} showLabel />,
    },
  ];

  return (
    <main className={styles.page}>
      <header className={styles.topBar}>
        <div>
          <h1 className={styles.title}>
            {isTa ? 'தினசரி பராமரிப்பு தாள்' : 'The Day Sheet — Design System'}
          </h1>
          <p className={styles.subtitle}>
            {isTa
              ? 'எளிய, தெளிவான குடும்ப பராமரிப்பு வடிவமைப்பு'
              : 'Calm, high-contrast components inspired by the weekly pill organizer and Tamil daily calendar.'}
          </p>
        </div>
        <LanguageToggle language={language} onChange={setLanguage} />
      </header>

      {showBanner && (
        <AlertBanner
          severity="high"
          title={isTa ? '▲ அவசர அறிவிப்பு' : '▲ Urgent Alert'}
          message={
            isTa
              ? 'காலை 08:00 மெட்ஃபார்மின் மருந்து தவறியது.'
              : 'Morning 08:00 Metformin dose was missed.'
          }
          dismissLabel={isTa ? 'மூடு' : 'Dismiss'}
          onDismiss={() => setShowBanner(false)}
        />
      )}

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {isTa ? 'நாள் தாள் மற்றும் மருந்து அட்டவணை' : 'DaySheet & LedgerTable'}
        </h2>
        <DaySheet
          dateNumeral="11"
          weekday={isTa ? 'வெள்ளிக்கிழமை' : 'Friday'}
          meta={isTa ? 'மீனாட்சி சுந்தரம் (74)' : 'Meenakshi Sundaram (74)'}
        >
          <LedgerTable columns={ledgerColumns} rows={ledgerRows} />
        </DaySheet>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {isTa ? 'மருந்து நிலை குறிகள்' : 'DoseMark States'}
        </h2>
        <div className={styles.row}>
          <DoseMark status="taken" language={language} showLabel />
          <DoseMark status="pending" language={language} showLabel />
          <DoseMark status="due_soon" language={language} showLabel />
          <DoseMark status="missed" language={language} showLabel />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {isTa ? 'வாராந்திர மாத்திரை அட்டவணை' : 'Weekly PillGrid (7 × 4)'}
        </h2>
        <PillGrid
          data={isTa ? SAMPLE_WEEK_TA : SAMPLE_WEEK_EN}
          language={language}
        />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {isTa ? 'பொத்தான்கள் மற்றும் SOS' : 'Buttons & Hold-to-Send SOS'}
        </h2>
        <div className={styles.row}>
          <Button variant="primary">
            {isTa ? 'எடுத்ததாக குறி' : 'Mark Taken'}
          </Button>
          <Button variant="secondary">
            {isTa ? 'விவரம் பார்' : 'View Details'}
          </Button>
          <Button variant="danger">
            {isTa ? 'நீக்கு' : 'Remove'}
          </Button>
        </div>
        <div className={styles.stack}>
          <HoldToSendButton
            label={isTa ? 'SOS — 2 வினாடிகள் அழுத்திப் பிடிக்கவும்' : 'SOS — Press and hold for 2 seconds'}
            holdingLabel={isTa ? 'அனுப்புகிறது...' : 'Hold to confirm SOS...'}
            onConfirm={() => setSosConfirmed(true)}
          />
          {sosConfirmed && (
            <span className={styles.statusNote}>
              {isTa ? 'SOS உறுதிப்படுத்தப்பட்டது!' : 'SOS confirmed!'}
            </span>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>
          {isTa ? 'உள்ளீட்டுப் புலங்கள்' : 'Form Fields'}
        </h2>
        <div className={styles.stack}>
          <Field
            id="elder-name"
            label={isTa ? 'முதியவர் பெயர்' : 'Elder Name'}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={isTa ? 'உதா: மீனாட்சி' : 'e.g. Meenakshi Sundaram'}
            helperText={isTa ? 'முழுப் பெயரை உள்ளிடவும்' : 'Enter full name as shown on medical records'}
          />
          <Field
            id="elder-age"
            label={isTa ? 'வயது' : 'Age'}
            value=""
            onChange={() => {}}
            errorText={isTa ? 'சரியான வயதை உள்ளிடவும்' : 'Please enter a valid age'}
          />
        </div>
      </section>
    </main>
  );
}

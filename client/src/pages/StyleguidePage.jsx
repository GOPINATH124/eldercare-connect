import { useState } from 'react';
import { AppBar } from '../components/ui/AppBar';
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

const PALETTE = [
  { name: '--jasmine', hex: '#F7F8F5' },
  { name: '--paper', hex: '#FFFFFF' },
  { name: '--ink', hex: '#14282B' },
  { name: '--ink-soft', hex: '#4F6467' },
  { name: '--line', hex: '#C9D6D4' },
  { name: '--teal-deep', hex: '#0B4F55' },
  { name: '--teal', hex: '#1E7F7A' },
  { name: '--zari', hex: '#D4A12A' },
  { name: '--kumkum', hex: '#B3202A' },
  { name: '--river', hex: '#2B6CA3' },
];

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
    <div className={styles.shell}>
      <AppBar title={isTa ? 'எல்டர்கேர் கனெக்ட்' : 'ElderCare Connect'}>
        <LanguageToggle language={language} onChange={setLanguage} />
      </AppBar>

      <main className={styles.page}>
        <div className={styles.intro}>
          <h1 className={styles.title}>
            {isTa ? 'தினசரி பராமரிப்பு தாள்' : 'The Day Sheet — Design System'}
          </h1>
          <p className={styles.subtitle}>
            {isTa
              ? 'தெளிவான நிறங்கள் மற்றும் கோர்வை எல்லை வடிவமைப்பு.'
              : 'Jasmine, deep teal, zari gold, kumkum, and river blue — high-contrast components.'}
          </p>
        </div>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {isTa ? 'நிறத் தட்டு' : 'Colour Palette'}
          </h2>
          <div className={styles.swatchRow}>
            {PALETTE.map((c) => (
              <div key={c.name} className={styles.swatchItem}>
                <div
                  className={styles.swatchColor}
                  style={{ backgroundColor: c.hex }}
                />
                <div className={styles.swatchMeta}>
                  <span className={styles.swatchName}>{c.name}</span>
                  <span className={styles.swatchHex}>{c.hex}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {isTa ? 'அறிவிப்பு பட்டைகள்' : 'AlertBanner States'}
          </h2>
          <div className={styles.bannerStack}>
            <AlertBanner
              severity="high"
              title={isTa ? '▲ அவசர அறிவிப்பு (SOS / தவறிய மருந்து)' : '▲ Urgent (SOS / Missed Dose)'}
              message={
                isTa
                  ? 'காலை 08:00 மெட்ஃபார்மின் மருந்து தவறியது.'
                  : 'Morning 08:00 Metformin dose was missed.'
              }
            />
            <AlertBanner
              severity="medium"
              title={isTa ? '● எச்சரிக்கை' : '● Warning'}
              message={
                isTa
                  ? 'இன்று மாலை இரத்த சர்க்கரை அளவைப் பதிவு செய்யவும்.'
                  : 'Evening blood sugar reading is due in 20 minutes.'
              }
            />
            <AlertBanner
              severity="info"
              title={isTa ? 'ℹ மருத்துவர் செய்தி' : 'ℹ Doctor & Appointment News'}
              message={
                isTa
                  ? 'டாக்டர் ரமேஷ் நாளை காலை 10:00 சந்திப்பை உறுதிப்படுத்தினார்.'
                  : 'Dr. Ramesh confirmed tomorrow’s 10:00 AM appointment.'
              }
            />
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>
            {isTa ? 'நாள் தாள் (கோர்வை எல்லை)' : 'DaySheet (Korvai Border) & LedgerTable'}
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
    </div>
  );
}

const cron = require('node-cron');
const Medicine = require('../models/Medicine');
const MedicineLog = require('../models/MedicineLog');
const Alert = require('../models/Alert');
const { emitToElder } = require('../config/socket');

// Get current date/time parts in Asia/Kolkata (IST)
const getKolkataNow = () => {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map = {};
  parts.forEach((p) => {
    map[p.type] = p.value;
  });

  const dateStr = `${map.year}-${map.month}-${map.day}`;
  const hhmm = `${map.hour === '24' ? '00' : map.hour}:${map.minute}`;
  const scheduledDate = new Date(`${dateStr}T${hhmm}:00+05:30`);
  const startOfToday = new Date(`${dateStr}T00:00:00+05:30`);

  return { now, hhmm, scheduledDate, startOfToday };
};

// Rule-based reminder & missed-dose check (no AI)
const runReminderCheck = async () => {
  try {
    const { now, hhmm, scheduledDate, startOfToday } = getKolkataNow();
    const missedAfterMinutes = Number(process.env.MISSED_AFTER_MINUTES) || 30;

    // 1. Create pending logs for active medicines matching current HH:mm
    const activeMedicines = await Medicine.find({
      active: true,
      startDate: { $lte: now },
      $or: [{ endDate: null }, { endDate: { $gte: startOfToday } }],
    });

    for (const med of activeMedicines) {
      if (med.times.includes(hhmm)) {
        const exists = await MedicineLog.findOne({
          medicine: med._id,
          scheduledTime: scheduledDate,
        });

        if (!exists) {
          await MedicineLog.create({
            medicine: med._id,
            elder: med.elder,
            scheduledTime: scheduledDate,
            status: 'pending',
          });
        }
      }
    }

    // 2. Mark overdue pending logs as missed and create rule-based Alerts
    const cutoffTime = new Date(now.getTime() - missedAfterMinutes * 60 * 1000);
    const overdueLogs = await MedicineLog.find({
      status: 'pending',
      scheduledTime: { $lt: cutoffTime },
    }).populate('medicine', 'name dosage');

    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    for (const log of overdueLogs) {
      log.status = 'missed';
      await log.save();

      // Count missed doses for this elder in the last 7 days
      const recentMissedCount = await MedicineLog.countDocuments({
        elder: log.elder,
        status: 'missed',
        scheduledTime: { $gte: sevenDaysAgo },
      });

      const severity = recentMissedCount >= 3 ? 'high' : 'medium';
      const medName = log.medicine ? log.medicine.name : 'Medicine';

      const alert = await Alert.create({
        elder: log.elder,
        type: 'missed_dose',
        severity,
        status: 'open',
        relatedLog: log._id,
        message: `Missed dose of ${medName} scheduled at ${log.scheduledTime.toLocaleTimeString(
          'en-IN',
          { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }
        )}`,
      });

      // Emit real-time alert to the elder's room
      emitToElder(log.elder, 'alert:new', alert);
    }
  } catch (error) {
    // Log error without crashing the server
    console.error('Reminder job error:', error.message);
  }
};

// Schedule the job to run every minute in Asia/Kolkata timezone
const startReminderJob = () => {
  cron.schedule('* * * * *', runReminderCheck, {
    timezone: 'Asia/Kolkata',
  });
  console.log('Medicine reminder job started (every minute, Asia/Kolkata)');
};

module.exports = { startReminderJob, runReminderCheck };

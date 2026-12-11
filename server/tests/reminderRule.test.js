const mongoose = require('mongoose');
const Elder = require('../models/Elder');
const Medicine = require('../models/Medicine');
const MedicineLog = require('../models/MedicineLog');
const Alert = require('../models/Alert');
const { runReminderCheck } = require('../jobs/reminderJob');

describe('Rule-Based Reminder Job', () => {
  it('marks a pending log older than 30 minutes as missed and creates an alert', async () => {
    const userId = new mongoose.Types.ObjectId();

    const elder = await Elder.create({
      name: 'Elder Rule',
      age: 78,
      familyMembers: [userId],
      createdBy: userId,
    });

    const med = await Medicine.create({
      elder: elder._id,
      name: 'Losartan',
      dosage: '1 tablet',
      times: ['08:00'],
      startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
      createdBy: userId,
    });

    // Scheduled 45 minutes ago (> 30 min threshold)
    const oldTime = new Date(Date.now() - 45 * 60 * 1000);
    const log = await MedicineLog.create({
      medicine: med._id,
      elder: elder._id,
      scheduledTime: oldTime,
      status: 'pending',
    });

    // Call the rule function directly (no cron schedule)
    await runReminderCheck();

    const updatedLog = await MedicineLog.findById(log._id);
    expect(updatedLog.status).toBe('missed');

    const alerts = await Alert.find({ elder: elder._id, type: 'missed_dose' });
    expect(alerts.length).toBe(1);
    expect(alerts[0].relatedLog.toString()).toBe(log._id.toString());
  });
});

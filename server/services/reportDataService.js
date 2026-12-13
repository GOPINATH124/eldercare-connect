const crypto = require('crypto');
const Elder = require('../models/Elder');
const MedicineLog = require('../models/MedicineLog');
const Alert = require('../models/Alert');
const Task = require('../models/Task');
const Vital = require('../models/Vital');

// Map Asia/Kolkata hour to part of day (11:59 morning, 12:00 afternoon, 04:59 night)
function getPartOfDay(date) {
  const hourStr = new Date(date).toLocaleString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  });
  const h = Number(hourStr === '24' ? '0' : hourStr);
  if (h >= 5 && h <= 11) return 'morning';
  if (h >= 12 && h <= 15) return 'afternoon';
  if (h >= 16 && h <= 19) return 'evening';
  return 'night';
}

function calcPercentage(taken, missed) {
  const denom = taken + missed;
  return denom > 0 ? Math.round((taken / denom) * 100) : null;
}

// Build deterministic, rule-based adherence report JSON (no AI, no phone/address)
async function buildAdherenceReport(elderId, days = 30, generatedByUser = {}) {
  const now = new Date();
  const fromDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  const elder = await Elder.findById(elderId)
    .populate('doctor', 'name')
    .populate('caregivers', 'name');

  const [logs, alerts, tasks, vitals] = await Promise.all([
    MedicineLog.find({
      elder: elderId,
      scheduledTime: { $gte: fromDate, $lte: now },
    })
      .populate('medicine', 'name dosage')
      .sort({ scheduledTime: -1 }),
    Alert.find({
      elder: elderId,
      createdAt: { $gte: fromDate, $lte: now },
    }),
    Task.find({
      elder: elderId,
      dueTime: { $gte: fromDate, $lte: now },
    }),
    Vital.find({
      elder: elderId,
      recordedAt: { $gte: fromDate, $lte: now },
    }).sort({ recordedAt: -1 }),
  ]);

  let taken = 0;
  let missed = 0;
  let pending = 0;
  let voiceCount = 0;
  let appCount = 0;

  const medMap = new Map();
  const byPartOfDay = {
    morning: { taken: 0, missed: 0 },
    afternoon: { taken: 0, missed: 0 },
    evening: { taken: 0, missed: 0 },
    night: { taken: 0, missed: 0 },
  };
  const missedList = [];

  logs.forEach((log) => {
    const part = getPartOfDay(log.scheduledTime);
    const medId = log.medicine?._id ? String(log.medicine._id) : String(log.medicine);
    const medName = log.medicine?.name || 'Medicine';
    const medDosage = log.medicine?.dosage || '';

    if (!medMap.has(medId)) {
      medMap.set(medId, { name: medName, dosage: medDosage, taken: 0, missed: 0 });
    }
    const medEntry = medMap.get(medId);

    if (log.status === 'taken') {
      taken += 1;
      medEntry.taken += 1;
      byPartOfDay[part].taken += 1;
      if (log.takenVia === 'voice') voiceCount += 1;
      else appCount += 1;
    } else if (log.status === 'missed') {
      missed += 1;
      medEntry.missed += 1;
      byPartOfDay[part].missed += 1;
      if (missedList.length < 50) {
        missedList.push({
          date: new Date(log.scheduledTime).toLocaleDateString('en-CA', {
            timeZone: 'Asia/Kolkata',
          }),
          time: new Date(log.scheduledTime).toLocaleTimeString('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
          }),
          medicine: medName,
        });
      }
    } else {
      pending += 1;
    }
  });

  const perMedicine = Array.from(medMap.values()).map((m) => ({
    ...m,
    percentage: calcPercentage(m.taken, m.missed),
  }));

  // Build dailyGrid for last min(days, 14) days
  const gridDays = Math.min(days, 14);
  const gridMap = {};
  const gridKeys = [];
  for (let i = gridDays - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    gridKeys.push(key);
    gridMap[key] = {
      date: key,
      label: d.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
      }),
      morning: 'none',
      afternoon: 'none',
      evening: 'none',
      night: 'none',
    };
  }

  const priority = { missed: 3, pending: 2, taken: 1, none: 0 };
  logs.forEach((log) => {
    const key = new Date(log.scheduledTime).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    if (!gridMap[key]) return;
    const part = getPartOfDay(log.scheduledTime);
    const cur = gridMap[key][part];
    if ((priority[log.status] || 0) >= (priority[cur] || 0)) {
      gridMap[key][part] = log.status;
    }
  });
  const dailyGrid = gridKeys.map((k) => gridMap[k]);

  // Alerts summary
  const alertsByType = {};
  let resolvedAlerts = 0;
  alerts.forEach((a) => {
    alertsByType[a.type] = (alertsByType[a.type] || 0) + 1;
    if (a.status === 'resolved') resolvedAlerts += 1;
  });

  // Tasks summary
  let tasksDone = 0;
  let tasksPending = 0;
  let tasksOverdue = 0;
  tasks.forEach((t) => {
    if (t.status === 'done') tasksDone += 1;
    else {
      tasksPending += 1;
      if (t.dueTime < now) tasksOverdue += 1;
    }
  });

  // Vitals per type (max 30 per type, newest first, no labels)
  const vitalsByType = {
    bp: [],
    sugar: [],
    pulse: [],
    weight: [],
    temperature: [],
  };
  vitals.forEach((v) => {
    if (vitalsByType[v.type] && vitalsByType[v.type].length < 30) {
      vitalsByType[v.type].push({
        date: v.recordedAt,
        value: v.value,
        value2: v.value2,
        unit: v.unit,
      });
    }
  });

  const coreData = {
    elder: {
      name: elder?.name || 'Elder',
      age: elder?.age || null,
      gender: elder?.gender || '',
      conditions: elder?.conditions || [],
      allergies: elder?.allergies || [],
      doctor: elder?.doctor?.name || null,
      caregivers: (elder?.caregivers || []).map((c) => c.name),
    },
    period: {
      from: fromDate.toISOString().slice(0, 10),
      to: now.toISOString().slice(0, 10),
      days,
    },
    overall: {
      taken,
      missed,
      pending,
      percentage: calcPercentage(taken, missed),
    },
    perMedicine,
    byPartOfDay,
    dailyGrid,
    missedList,
    confirmation: {
      voice: voiceCount,
      app: appCount,
    },
    alerts: {
      total: alerts.length,
      resolved: resolvedAlerts,
      byType: alertsByType,
    },
    tasks: {
      done: tasksDone,
      pending: tasksPending,
      overdue: tasksOverdue,
    },
    vitals: vitalsByType,
  };

  // Deterministic 12-char SHA-256 reportId without generatedAt
  const reportId = crypto
    .createHash('sha256')
    .update(JSON.stringify(coreData))
    .digest('hex')
    .slice(0, 12);

  return {
    ...coreData,
    period: {
      ...coreData.period,
      generatedAt: now.toISOString(),
      generatedBy: {
        name: generatedByUser?.name || 'User',
        role: generatedByUser?.role || '',
      },
    },
    reportId,
  };
}

module.exports = { getPartOfDay, buildAdherenceReport };

const MedicineLog = require('../models/MedicineLog');
const Vital = require('../models/Vital');
const Alert = require('../models/Alert');
const Task = require('../models/Task');
const Elder = require('../models/Elder');
const AgentRun = require('../models/AgentRun');
const ApprovalRequest = require('../models/ApprovalRequest');
const { retrieve } = require('./retrievalService');
const { emitToElder } = require('../config/socket');

// Gemini function declarations (elderId is NEVER a parameter)
const TOOL_DECLARATIONS = [
  {
    name: 'getRecentLogs',
    description: 'Get per-day counts of taken, missed, and pending doses plus missed medicine names.',
    parameters: {
      type: 'OBJECT',
      properties: {
        days: { type: 'INTEGER', description: 'Number of days (1 to 14)' },
      },
    },
  },
  {
    name: 'getRecentVitals',
    description: 'Get recorded vital readings (type, values, date) for the last N days.',
    parameters: {
      type: 'OBJECT',
      properties: {
        days: { type: 'INTEGER', description: 'Number of days (1 to 14)' },
      },
    },
  },
  {
    name: 'getOpenAlerts',
    description: 'Get open alerts for this elder (type, severity, time).',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'getTaskStatus',
    description: 'Get counts of caregiver tasks done, pending, and overdue.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'searchRecords',
    description: 'Search uploaded medical documents for relevant passages.',
    parameters: {
      type: 'OBJECT',
      properties: {
        question: { type: 'STRING', description: 'Search query' },
      },
      required: ['question'],
    },
  },
  {
    name: 'notifyFamily',
    description: 'Send a short coordination notice to the family (max 300 chars).',
    parameters: {
      type: 'OBJECT',
      properties: {
        message: { type: 'STRING', description: 'Short notice message (max 300 chars)' },
      },
      required: ['message'],
    },
  },
  {
    name: 'requestCaregiverCheck',
    description: 'Create one check-in task for the elder caregiver due in 1 hour.',
    parameters: {
      type: 'OBJECT',
      properties: {
        note: { type: 'STRING', description: 'Short instruction for caregiver' },
      },
    },
  },
  {
    name: 'proposeAppointment',
    description: 'Propose a doctor appointment that requires family approval before booking.',
    parameters: {
      type: 'OBJECT',
      properties: {
        dateTime: { type: 'STRING', description: 'Future ISO date-time string' },
        reason: { type: 'STRING', description: 'Reason for the doctor visit' },
      },
      required: ['dateTime', 'reason'],
    },
  },
  {
    name: 'saveReport',
    description: 'Save the final coordination report and finish the run (max 1500 chars).',
    parameters: {
      type: 'OBJECT',
      properties: {
        text: { type: 'STRING', description: 'Final plain summary report' },
      },
      required: ['text'],
    },
  },
];

// Keep every tool result under 3000 characters
function capResult(obj) {
  const str = JSON.stringify(obj);
  if (str.length <= 3000) return obj;
  return { truncated: true, preview: str.slice(0, 2900) };
}

const TOOL_HANDLERS = {
  async getRecentLogs(args, { elderId }) {
    const days = Math.min(14, Math.max(1, Number(args?.days) || 7));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const logs = await MedicineLog.find({
      elder: elderId,
      scheduledTime: { $gte: since },
    }).populate('medicine', 'name');

    const perDay = {};
    const missedMedicines = new Set();
    logs.forEach((l) => {
      const day = l.scheduledTime.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (!perDay[day]) perDay[day] = { taken: 0, missed: 0, pending: 0 };
      if (perDay[day][l.status] !== undefined) perDay[day][l.status] += 1;
      if (l.status === 'missed' && l.medicine?.name) {
        missedMedicines.add(l.medicine.name);
      }
    });

    return {
      days,
      total: logs.length,
      perDay,
      missedMedicines: Array.from(missedMedicines),
    };
  },

  async getRecentVitals(args, { elderId }) {
    const days = Math.min(14, Math.max(1, Number(args?.days) || 7));
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const vitals = await Vital.find({
      elder: elderId,
      recordedAt: { $gte: since },
    })
      .sort({ recordedAt: -1 })
      .limit(30);

    return {
      days,
      readings: vitals.map((v) => ({
        type: v.type,
        value: v.value,
        value2: v.value2,
        unit: v.unit,
        date: v.recordedAt,
      })),
    };
  },

  async getOpenAlerts(_args, { elderId }) {
    const alerts = await Alert.find({ elder: elderId, status: 'open' })
      .sort({ createdAt: -1 })
      .limit(20);

    return {
      openAlerts: alerts.map((a) => ({
        type: a.type,
        severity: a.severity,
        time: a.createdAt,
      })),
    };
  },

  async getTaskStatus(_args, { elderId }) {
    const now = new Date();
    const tasks = await Task.find({ elder: elderId }).select('status dueTime');
    let done = 0;
    let pending = 0;
    let overdue = 0;
    tasks.forEach((t) => {
      if (t.status === 'done') done += 1;
      else {
        pending += 1;
        if (t.dueTime < now) overdue += 1;
      }
    });
    return { done, pending, overdue };
  },

  async searchRecords(args, { elderId }) {
    const q = String(args?.question || '').trim();
    if (!q) return { passages: [] };
    try {
      const passages = await retrieve(elderId, q, 3);
      return {
        passages: passages.map((p) => ({
          title: p.documentTitle,
          snippet: String(p.text || '').slice(0, 500),
        })),
      };
    } catch {
      return { passages: [] };
    }
  },

  async notifyFamily(args, { elderId }) {
    const msg = String(args?.message || '').trim().slice(0, 300);
    if (!msg) return { error: 'Message is required' };

    const alert = await Alert.create({
      elder: elderId,
      type: 'agent_notice',
      severity: 'medium',
      status: 'open',
      message: msg,
    });

    emitToElder(elderId, 'alert:new', alert);
    return { created: true, alertId: String(alert._id) };
  },

  async requestCaregiverCheck(args, { elderId }) {
    const elder = await Elder.findById(elderId);
    if (!elder || !elder.caregivers || elder.caregivers.length === 0) {
      return { created: false, reason: 'No caregiver assigned to this elder' };
    }

    const existingOpen = await Task.findOne({
      elder: elderId,
      status: 'pending',
      title: `Check on ${elder.name}`,
    });
    if (existingOpen) {
      return { created: false, reason: 'An open agent check-in task already exists' };
    }

    const task = await Task.create({
      elder: elderId,
      title: `Check on ${elder.name}`,
      description: String(args?.note || 'Care agent requested a check-in').slice(0, 300),
      assignedTo: elder.caregivers[0],
      dueTime: new Date(Date.now() + 60 * 60 * 1000),
      createdBy: elder.familyMembers?.[0] || elder.createdBy,
    });

    return { created: true, taskId: String(task._id) };
  },

  async proposeAppointment(args, { elderId, runId }) {
    const elder = await Elder.findById(elderId);
    if (!elder || !elder.doctor) {
      return { error: 'No doctor assigned to this elder' };
    }
    const dt = new Date(args?.dateTime);
    if (isNaN(dt.getTime()) || dt <= new Date()) {
      return { error: 'dateTime must be a valid future date' };
    }
    const reason = String(args?.reason || 'Care review').trim().slice(0, 300);
    const approvalHours = Number(process.env.AGENT_APPROVAL_HOURS) || 24;

    const approval = await ApprovalRequest.create({
      run: runId,
      elder: elderId,
      type: 'appointment',
      payload: {
        doctor: elder.doctor,
        dateTime: dt,
        reason,
      },
      status: 'pending',
      expiresAt: new Date(Date.now() + approvalHours * 60 * 60 * 1000),
    });

    emitToElder(elderId, 'approval:new', approval);
    return {
      status: 'waiting for family approval',
      approvalId: String(approval._id),
    };
  },

  async saveReport(args, { runId }) {
    const text = String(args?.text || '').trim().slice(0, 1500);
    if (!text) return { error: 'Report text is required' };
    await AgentRun.findByIdAndUpdate(runId, { report: text });
    return { saved: true };
  },
};

// Execute a tool strictly through the whitelist using server-set context
async function executeTool(toolName, rawArgs, context) {
  const handler = TOOL_HANDLERS[toolName];
  if (!handler) {
    return {
      blocked: true,
      ok: false,
      result: { error: `Tool "${toolName}" is not allowed` },
    };
  }

  try {
    const rawResult = await handler(rawArgs || {}, context);
    return {
      blocked: false,
      ok: !rawResult?.error,
      result: capResult(rawResult),
    };
  } catch (error) {
    return {
      blocked: false,
      ok: false,
      result: { error: error.message || 'Tool execution failed' },
    };
  }
}

module.exports = { TOOL_DECLARATIONS, executeTool };

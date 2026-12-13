const AuditLog = require('../models/AuditLog');
const { buildAdherenceReport } = require('../services/reportDataService');
const { renderAdherencePdf } = require('../services/pdfReportService');

const ALLOWED_DAYS = [7, 30, 90];
const ALLOWED_LANGS = ['en', 'ta'];

// In-memory rate limit: max 10 report requests per user per hour
const reportHistory = new Map();
const MAX_REPORTS_PER_HOUR = 10;

function checkReportRateLimit(userId) {
  const key = String(userId);
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (reportHistory.get(key) || []).filter((ts) => ts > oneHourAgo);
  if (recent.length >= MAX_REPORTS_PER_HOUR) {
    return false;
  }
  recent.push(Date.now());
  reportHistory.set(key, recent);
  return true;
}

function parseReportQuery(req) {
  const days = req.query.days !== undefined ? Number(req.query.days) : 30;
  const language = req.query.language || 'en';

  if (!ALLOWED_DAYS.includes(days)) {
    return { error: 'days must be 7, 30, or 90' };
  }
  if (!ALLOWED_LANGS.includes(language)) {
    return { error: 'language must be en or ta' };
  }
  return { days, language };
}

// @desc    Get adherence report JSON for on-screen preview
// @route   GET /api/elders/:elderId/reports/adherence
const getAdherenceReportJson = async (req, res, next) => {
  try {
    const parsed = parseReportQuery(req);
    if (parsed.error) {
      return res.status(400).json({
        success: false,
        message: parsed.error,
        data: null,
      });
    }

    if (!checkReportRateLimit(req.user._id)) {
      return res.status(429).json({
        success: false,
        message: 'You have reached the report limit for this hour.',
        data: null,
      });
    }

    const report = await buildAdherenceReport(
      req.elder._id,
      parsed.days,
      req.user
    );

    return res.status(200).json({
      success: true,
      message: 'Adherence report generated successfully',
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Download adherence report PDF
// @route   GET /api/elders/:elderId/reports/adherence.pdf
const getAdherenceReportPdf = async (req, res, next) => {
  try {
    const parsed = parseReportQuery(req);
    if (parsed.error) {
      return res.status(400).json({
        success: false,
        message: parsed.error,
        data: null,
      });
    }

    if (!checkReportRateLimit(req.user._id)) {
      return res.status(429).json({
        success: false,
        message: 'You have reached the report limit for this hour.',
        data: null,
      });
    }

    const report = await buildAdherenceReport(
      req.elder._id,
      parsed.days,
      req.user
    );

    await AuditLog.create({
      action: 'report_download',
      user: req.user._id,
      elder: req.elder._id,
    });

    const slug = String(report.elder.name || 'elder')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const todayStr = new Date().toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    const filename = `eldercare-${slug || 'elder'}-adherence-${todayStr}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    renderAdherencePdf(report, parsed.language, res);
  } catch (error) {
    next(error);
  }
};

function resetReportRateLimit() {
  reportHistory.clear();
}

module.exports = {
  getAdherenceReportJson,
  getAdherenceReportPdf,
  resetReportRateLimit,
};

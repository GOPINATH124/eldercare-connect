const { getSummaryData } = require('../services/summaryDataService');
const { buildRuleSummary } = require('../services/ruleSummaryService');
const { generateSummary } = require('../services/geminiService');

// In-memory cache: key -> { payload, expiresAt }
const summaryCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DISCLAIMER =
  'This summary is for information only and is not medical advice.';

// @desc    Get daily care summary (AI with rule-based fallback)
// @route   GET /api/elders/:elderId/summary
const getElderSummary = async (req, res, next) => {
  try {
    const rawDays = parseInt(req.query.days, 10) || 1;
    const days = Math.min(7, Math.max(1, rawDays));
    const language = req.query.language === 'ta' ? 'ta' : 'en';

    const cacheKey = `${req.elder._id}:${days}:${language}`;
    const cached = summaryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return res.status(200).json({
        success: true,
        message: 'Daily summary fetched successfully (cached)',
        data: cached.payload,
      });
    }

    // 1. Collect anonymized care data & compute rule-based stats
    const data = await getSummaryData(req.elder._id, days);
    const ruleResult = buildRuleSummary(data);

    // 2. Try Gemini; fall back to rule-based summary if it returns null
    const aiResult = await generateSummary({ ...data, language });

    const payload = {
      summary: aiResult ? aiResult.summary : ruleResult.summaryText,
      concerns: aiResult ? aiResult.concerns : ruleResult.concerns,
      source: aiResult ? 'ai' : 'rules',
      generatedAt: new Date().toISOString(),
      stats: ruleResult.stats,
      disclaimer: DISCLAIMER,
    };

    summaryCache.set(cacheKey, {
      payload,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return res.status(200).json({
      success: true,
      message: 'Daily summary generated successfully',
      data: payload,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getElderSummary };

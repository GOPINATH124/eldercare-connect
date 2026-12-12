const { VOICE_WORDS } = require('../config/voiceWords');

// Rule-based speech interpreter: returns "yes", "no", or "unclear"
function interpretSpeech(text, language = 'en-IN', confidence = 0) {
  const minConf = Number(process.env.VOICE_SPEECH_MIN_CONFIDENCE) || 0.6;
  const conf = Number(confidence);

  if (isNaN(conf) || conf < minConf) {
    return 'unclear';
  }

  const normalized = String(text || '').toLowerCase().trim();
  if (!normalized) {
    return 'unclear';
  }

  const dict = VOICE_WORDS[language] || VOICE_WORDS['en-IN'];

  // Check noWords FIRST so "இன்னும் இல்லை" or "not yet" never counts as yes
  const matchedNo = dict.noWords.some((phrase) =>
    normalized.includes(phrase.toLowerCase())
  );
  if (matchedNo) {
    return 'no';
  }

  const matchedYes = dict.yesWords.some((phrase) =>
    normalized.includes(phrase.toLowerCase())
  );
  if (matchedYes) {
    return 'yes';
  }

  return 'unclear';
}

module.exports = { interpretSpeech };

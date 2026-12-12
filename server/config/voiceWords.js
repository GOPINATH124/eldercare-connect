// Fixed word lists for rule-based speech confirmation (no AI)

// Must be proofread and extended by a native Tamil speaker.
const VOICE_WORDS = {
  'ta-IN': {
    yesWords: ['ஆம்', 'ஆமா', 'சரி', 'எடுத்தேன்', 'சாப்பிட்டேன்', 'எடுத்துட்டேன்', 'yes', 'okay', 'ok', 'taken'],
    noWords: ['இன்னும் இல்லை', 'இல்லை', 'வேண்டாம்', 'எடுக்கவில்லை', 'no', 'not yet'],
  },
  'en-IN': {
    yesWords: ['yes', 'yeah', 'yep', 'okay', 'ok', 'taken', 'done', 'took it'],
    noWords: ['not yet', 'no', 'nope', 'did not', "didn't", 'later'],
  },
};

module.exports = { VOICE_WORDS };

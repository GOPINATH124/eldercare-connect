// Fixed, rule-based voice message templates (no AI, no medical advice)

function getVoiceMessages({
  elderName,
  medicineName,
  sayMedicineNames,
  language,
  speechEnabled = false,
}) {
  const safeName = elderName || 'Elder';

  if (language === 'ta-IN') {
    // Must be proofread by a native Tamil speaker.
    const medPart =
      sayMedicineNames && medicineName
        ? `${medicineName} மருந்தை`
        : 'உங்கள் மருந்துகளை';

    const promptAction = speechEnabled
      ? 'எடுத்திருந்தால் 1 ஐ அழுத்தவும் அல்லது ஆம் என்று சொல்லவும். இன்னும் இல்லை என்றால் 2 ஐ அழுத்தவும்.'
      : 'எடுத்த பிறகு 1 ஐ அழுத்தவும். இன்னும் இல்லை என்றால் 2 ஐ அழுத்தவும்.';

    return {
      reminder: `வணக்கம் ${safeName}. ${medPart} எடுக்கும் நேரம். ${promptAction}`,
      repeat: 'தயவுசெய்து எடுத்திருந்தால் 1 ஐ அழுத்தவும்.',
      thankyou: 'நன்றி. உங்கள் மருந்து பதிவு செய்யப்பட்டது. வணக்கம்.',
      notyet: 'சரி. சிறிது நேரம் கழித்து மீண்டும் நினைவூட்டுவோம். வணக்கம்.',
      goodbye: 'நன்றி. வணக்கம்.',
      test: `வணக்கம் ${safeName}. இது எல்டர்கேர் கனெக்ட் சோதனை அழைப்பு. வணக்கம்.`,
    };
  }

  const medPart =
    sayMedicineNames && medicineName
      ? `your medicine ${medicineName}`
      : 'your medicines';

  const promptAction = speechEnabled
    ? 'Press 1 or say yes if you have taken it, or press 2 or say no if not yet.'
    : 'Press 1 after taking it, or press 2 if not yet.';

  return {
    reminder: `Hello ${safeName}. It is time to take ${medPart}. ${promptAction}`,
    repeat: 'Please press 1 if you have taken your medicine.',
    thankyou: 'Thank you. Your dose has been recorded. Goodbye.',
    notyet: 'Okay, we will remind you again soon. Goodbye.',
    goodbye: 'Goodbye.',
    test: `Hello ${safeName}. This is a test reminder call from ElderCare Connect. Goodbye.`,
  };
}

module.exports = { getVoiceMessages };

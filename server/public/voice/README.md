# Pre-recorded Tamil Voice Audio Fallback

When `TWILIO_TTS_VOICE` is left empty in `server/.env` and an elder's voice language is `ta-IN`, Twilio plays static `.mp3` files from this folder (`/voice/<name>.mp3`).

Record and place these short Tamil `.mp3` files here (16kHz/22kHz mono MP3):

1. `reminder.mp3` — "வணக்கம். உங்கள் மருந்துகளை எடுக்கும் நேரம் வந்துவிட்டது. எடுத்த பிறகு 1 ஐ அழுத்தவும். இன்னும் எடுக்கவில்லை என்றால் 2 ஐ அழுத்தவும்."
2. `repeat.mp3` — "தயவுசெய்து 1 அல்லது 2 ஐ அழுத்தவும்."
3. `thankyou.mp3` — "நன்றி. உங்கள் மருந்து பதிவு செய்யப்பட்டது."
4. `notyet.mp3` — "சரி, சிறிது நேரம் கழித்து மீண்டும் நினைவூட்டுவோம்."
5. `goodbye.mp3` — "நன்றி. வணக்கம்."
6. `test.mp3` — "வணக்கம். இது எல்டர்கேர் கனெக்ட் சோதனை அழைப்பு."

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

// Check Tamil shaping carefully; if letters look broken, switch the PDF renderer to Puppeteer (HTML to PDF) for Tamil.

const COLORS = {
  tealDeep: '#0B4F55',
  teal: '#1E7F7A',
  zari: '#D4A12A',
  kumkum: '#B3202A',
  ink: '#14282B',
  inkSoft: '#4F6467',
  line: '#C9D6D4',
  paper: '#FFFFFF',
};

const LABELS = {
  en: {
    title: 'Medicine adherence report',
    overall: 'Overall adherence',
    noDoses: 'No doses recorded',
    taken: 'Taken',
    missed: 'Missed',
    pending: 'Pending',
    perMedicine: 'Per-medicine adherence',
    medicine: 'Medicine',
    dosage: 'Dosage',
    rate: 'Rate',
    byPart: 'By part of day',
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
    pillGrid: 'Pill grid (last up to 14 days)',
    legend: 'Legend: Filled teal = Taken | Red cross = Missed | Hollow ring = Pending | Dash = None',
    missedList: 'Missed doses',
    confirmation: 'Dose confirmation',
    confirmedVoice: 'Confirmed by phone call',
    confirmedApp: 'Marked in app',
    alertsTasks: 'Alerts and tasks',
    vitalsTitle: 'Recorded vitals',
    date: 'Date',
    value: 'Value',
    unit: 'Unit',
  },
  ta: {
    title: 'மருந்து ஒழுங்கு அறிக்கை',
    overall: 'மொத்த மருந்து ஒழுங்கு',
    noDoses: 'மருந்து பதிவுகள் இல்லை',
    taken: 'எடுத்தது',
    missed: 'தவறியது',
    pending: 'நிலுவை',
    perMedicine: 'மருந்து வாரியான ஒழுங்கு',
    medicine: 'மருந்து',
    dosage: 'அளவு',
    rate: 'சதவீதம்',
    byPart: 'நாளின் பகுதி வாரியாக',
    morning: 'காலை',
    afternoon: 'மதியம்',
    evening: 'மாலை',
    night: 'இரவு',
    pillGrid: 'மாத்திரை அட்டவணை (கடந்த 14 நாட்கள்)',
    legend: 'குறிப்பு: பச்சை வட்டம் = எடுத்தது | சிவப்பு = தவறியது | வளையம் = நிலுவை | கோடு = இல்லை',
    missedList: 'தவறிய மருந்துகள்',
    confirmation: 'உறுதிப்படுத்தல் முறை',
    confirmedVoice: 'தொலைபேசி அழைப்பு மூலம்',
    confirmedApp: 'செயலி மூலம்',
    alertsTasks: 'எச்சரிக்கைகள் மற்றும் பணிகள்',
    vitalsTitle: 'பதிவு செய்யப்பட்ட உடல் அளவுகள்',
    date: 'தேதி',
    value: 'அளவு',
    unit: 'அலகு',
  },
};

function ensureSpace(doc, needed = 70) {
  if (doc.y + needed > doc.page.height - 65) {
    doc.addPage();
  }
}

function drawHeader(doc, data, L, fontBold, fontRegular) {
  const pageW = doc.page.width;
  doc.rect(0, 0, pageW, 68).fill(COLORS.tealDeep);
  doc.rect(0, 68, pageW, 2).fill(COLORS.zari);

  doc
    .font(fontBold)
    .fontSize(18)
    .fillColor(COLORS.paper)
    .text(L.title, 40, 16);

  doc
    .font(fontRegular)
    .fontSize(10)
    .fillColor(COLORS.paper)
    .text(
      `${data.elder.name} (${data.elder.age || '-'})  |  ${data.period.from} to ${data.period.to} (${data.period.days} days)`,
      40,
      42
    );

  doc.fillColor(COLORS.ink);
  doc.y = 86;
}

function drawTableRow(doc, cols, widths, isHeader, fontBold, fontRegular) {
  ensureSpace(doc, 24);
  const startX = 40;
  const y = doc.y;
  let x = startX;

  doc.font(isHeader ? fontBold : fontRegular).fontSize(10).fillColor(COLORS.ink);

  cols.forEach((text, i) => {
    doc.text(String(text ?? ''), x + 4, y + 4, {
      width: widths[i] - 8,
      ellipsis: true,
    });
    x += widths[i];
  });

  const lineY = y + 20;
  const totalW = widths.reduce((a, b) => a + b, 0);
  doc
    .moveTo(startX, lineY)
    .lineTo(startX + totalW, lineY)
    .lineWidth(isHeader ? 1.5 : 0.5)
    .strokeColor(isHeader ? COLORS.ink : COLORS.line)
    .stroke();

  doc.y = lineY + 2;
}

function renderAdherencePdf(data, language = 'en', resStream) {
  const L = LABELS[language === 'ta' ? 'ta' : 'en'];
  const doc = new PDFDocument({
    size: 'A4',
    margin: 40,
    bufferPages: true,
  });

  doc.pipe(resStream);

  // Register Hind Madurai TTF fonts if present
  const fontsDir = path.join(__dirname, '..', 'assets', 'fonts');
  const regPath = path.join(fontsDir, 'HindMadurai-Regular.ttf');
  const boldPath = path.join(fontsDir, 'HindMadurai-Bold.ttf');
  let fontRegular = 'Helvetica';
  let fontBold = 'Helvetica-Bold';

  if (fs.existsSync(regPath) && fs.existsSync(boldPath)) {
    doc.registerFont('HindRegular', regPath);
    doc.registerFont('HindBold', boldPath);
    fontRegular = 'HindRegular';
    fontBold = 'HindBold';
  }

  // PAGE 1: Header, Overall Adherence, Per-Medicine, By Part of Day
  drawHeader(doc, data, L, fontBold, fontRegular);

  doc.font(fontBold).fontSize(13).text(L.overall, 40);
  const pctText =
    data.overall.percentage !== null
      ? `${data.overall.percentage}%`
      : L.noDoses;
  doc.font(fontBold).fontSize(28).fillColor(COLORS.tealDeep).text(pctText, 40);
  doc
    .font(fontRegular)
    .fontSize(11)
    .fillColor(COLORS.ink)
    .text(
      `${L.taken}: ${data.overall.taken}   |   ${L.missed}: ${data.overall.missed}   |   ${L.pending}: ${data.overall.pending}`,
      40
    );
  doc.moveDown(1);

  // Per-medicine table
  doc.font(fontBold).fontSize(13).text(L.perMedicine, 40);
  doc.moveDown(0.3);
  drawTableRow(
    doc,
    [L.medicine, L.dosage, L.taken, L.missed, L.rate],
    [170, 110, 70, 70, 95],
    true,
    fontBold,
    fontRegular
  );
  data.perMedicine.forEach((m) => {
    drawTableRow(
      doc,
      [
        m.name,
        m.dosage,
        m.taken,
        m.missed,
        m.percentage !== null ? `${m.percentage}%` : '-',
      ],
      [170, 110, 70, 70, 95],
      false,
      fontBold,
      fontRegular
    );
  });
  doc.moveDown(1);

  // By part of day table
  doc.font(fontBold).fontSize(13).text(L.byPart, 40);
  doc.moveDown(0.3);
  drawTableRow(
    doc,
    ['Part of day', L.taken, L.missed],
    [220, 145, 150],
    true,
    fontBold,
    fontRegular
  );
  ['morning', 'afternoon', 'evening', 'night'].forEach((part) => {
    const row = data.byPartOfDay[part] || { taken: 0, missed: 0 };
    drawTableRow(
      doc,
      [L[part], row.taken, row.missed],
      [220, 145, 150],
      false,
      fontBold,
      fontRegular
    );
  });

  // PAGE 2: Pill Grid (rows = parts of day, columns = dates) + Missed List + Summary + Vitals
  doc.addPage();
  doc.font(fontBold).fontSize(13).fillColor(COLORS.ink).text(L.pillGrid, 40, 40);
  doc.moveDown(0.5);

  const grid = data.dailyGrid || [];
  if (grid.length > 0) {
    const labelColW = 80;
    const colW = Math.min(30, Math.floor((515 - labelColW) / grid.length));
    let gy = doc.y;

    // Date headers
    doc.font(fontBold).fontSize(7).fillColor(COLORS.ink);
    grid.forEach((d, idx) => {
      doc.text(d.label, 40 + labelColW + idx * colW, gy, {
        width: colW,
        align: 'center',
      });
    });
    gy += 18;

    ['morning', 'afternoon', 'evening', 'night'].forEach((part) => {
      doc.font(fontBold).fontSize(9).fillColor(COLORS.ink).text(L[part], 40, gy + 3);
      grid.forEach((d, idx) => {
        const cx = 40 + labelColW + idx * colW + colW / 2;
        const cy = gy + 8;
        const st = d[part];

        if (st === 'taken') {
          doc.circle(cx, cy, 6).fill(COLORS.teal);
        } else if (st === 'missed') {
          doc.circle(cx, cy, 6).fill(COLORS.kumkum);
          doc
            .moveTo(cx - 2.5, cy - 2.5)
            .lineTo(cx + 2.5, cy + 2.5)
            .moveTo(cx + 2.5, cy - 2.5)
            .lineTo(cx - 2.5, cy + 2.5)
            .lineWidth(1.2)
            .strokeColor(COLORS.paper)
            .stroke();
        } else if (st === 'pending') {
          doc.circle(cx, cy, 5.5).lineWidth(1.2).strokeColor(COLORS.ink).stroke();
        } else {
          doc
            .moveTo(cx - 3, cy)
            .lineTo(cx + 3, cy)
            .lineWidth(1)
            .strokeColor(COLORS.line)
            .stroke();
        }
      });
      gy += 22;
    });

    doc.y = gy + 6;
    doc.font(fontRegular).fontSize(8.5).fillColor(COLORS.inkSoft).text(L.legend, 40);
    doc.moveDown(1);
  }

  // Confirmation, Alerts & Tasks summary
  ensureSpace(doc, 70);
  doc.font(fontBold).fontSize(12).fillColor(COLORS.ink).text(L.confirmation, 40);
  doc
    .font(fontRegular)
    .fontSize(10)
    .text(`${L.confirmedVoice}: ${data.confirmation.voice}   |   ${L.confirmedApp}: ${data.confirmation.app}`, 40);
  doc.moveDown(0.6);

  doc.font(fontBold).fontSize(12).text(L.alertsTasks, 40);
  doc
    .font(fontRegular)
    .fontSize(10)
    .text(
      `Alerts: ${data.alerts.total} (${data.alerts.resolved} resolved)   |   Tasks: ${data.tasks.done} done, ${data.tasks.pending} pending (${data.tasks.overdue} overdue)`,
      40
    );
  doc.moveDown(1);

  // Missed list (up to 50)
  if (data.missedList.length > 0) {
    ensureSpace(doc, 60);
    doc.font(fontBold).fontSize(12).text(L.missedList, 40);
    doc.moveDown(0.3);
    drawTableRow(doc, [L.date, 'Time', L.medicine], [120, 100, 295], true, fontBold, fontRegular);
    data.missedList.forEach((m) => {
      drawTableRow(doc, [m.date, m.time, m.medicine], [120, 100, 295], false, fontBold, fontRegular);
    });
    doc.moveDown(1);
  }

  // Vitals plain tables per type
  const vitalTypes = ['bp', 'sugar', 'pulse', 'weight', 'temperature'];
  vitalTypes.forEach((vType) => {
    const list = data.vitals[vType] || [];
    if (list.length === 0) return;

    ensureSpace(doc, 70);
    doc.font(fontBold).fontSize(12).fillColor(COLORS.ink).text(`${L.vitalsTitle} — ${vType.toUpperCase()}`, 40);
    doc.moveDown(0.3);
    drawTableRow(doc, [L.date, L.value, L.unit], [220, 150, 145], true, fontBold, fontRegular);
    list.forEach((r) => {
      const valStr = r.value2 !== null && r.value2 !== undefined ? `${r.value}/${r.value2}` : String(r.value);
      const dateStr = new Date(r.date).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'short',
        timeStyle: 'short',
      });
      drawTableRow(doc, [dateStr, valStr, r.unit], [220, 150, 145], false, fontBold, fontRegular);
    });
    doc.moveDown(0.8);
  });

  // Draw footer on every page (Page n of m)
  const range = doc.bufferedPageRange();
  const genDate = new Date(data.period.generatedAt).toLocaleDateString('en-IN');
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .font(fontRegular)
      .fontSize(8)
      .fillColor(COLORS.inkSoft)
      .text(
        `Recorded data only. Not medical advice. Generated ${genDate} by ElderCare Connect. Report ID ${data.reportId}. Page ${i + 1} of ${range.count}.`,
        40,
        doc.page.height - 35,
        { width: doc.page.width - 80, align: 'center' }
      );
  }

  doc.end();
}

module.exports = { renderAdherencePdf };

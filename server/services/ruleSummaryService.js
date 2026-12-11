// Build a deterministic, rule-based care summary and stats (no AI)
const buildRuleSummary = (data) => {
  const { taken, missed, pending, total, missedMedicines } = data.medicineLogs;
  const adherencePercentage =
    total > 0 ? Math.round((taken / total) * 100) : null;

  // Find latest reading for each vital type
  const latestVitals = {};
  data.vitals.forEach((v) => {
    latestVitals[v.type] =
      v.type === 'bp' && v.value2 !== null
        ? `${v.value}/${v.value2} ${v.unit}`
        : `${v.value} ${v.unit}`;
  });

  const openAlertsCount = data.alerts.filter((a) => a.status === 'open').length;

  const stats = {
    days: data.days,
    totalDoses: total,
    takenDoses: taken,
    missedDoses: missed,
    pendingDoses: pending,
    adherencePercentage,
    missedMedicines,
    tasksDone: data.tasks.completedCount,
    tasksPending: data.tasks.pendingCount,
    latestVitals,
    openAlertsCount,
  };

  // Build simple factual summary text
  const parts = [];
  if (total === 0) {
    parts.push(`No medicine doses were scheduled in the last ${data.days} day(s).`);
  } else {
    parts.push(
      `Medicine adherence is ${adherencePercentage}% (${taken} of ${total} doses taken, ${missed} missed, ${pending} pending).`
    );
  }

  if (missed > 0 && missedMedicines.length > 0) {
    parts.push(`Missed medicines: ${missedMedicines.join(', ')}.`);
  }

  parts.push(
    `Caregiver tasks: ${data.tasks.completedCount} completed, ${data.tasks.pendingCount} pending.`
  );

  const vitalEntries = Object.entries(latestVitals);
  if (vitalEntries.length > 0) {
    const formatted = vitalEntries.map(([k, val]) => `${k}: ${val}`).join(', ');
    parts.push(`Latest vitals: ${formatted}.`);
  } else {
    parts.push('No vitals recorded in this period.');
  }

  parts.push(`Open alerts: ${openAlertsCount}.`);

  // Rule-based concern flags (no diagnosis)
  const concerns = [];
  if (missed > 0) {
    concerns.push(`${missed} missed medicine dose(s) recorded.`);
  }
  if (openAlertsCount > 0) {
    concerns.push(`${openAlertsCount} open alert(s) need attention.`);
  }

  return {
    summaryText: parts.join(' '),
    concerns,
    stats,
    source: 'rules',
  };
};

module.exports = { buildRuleSummary };

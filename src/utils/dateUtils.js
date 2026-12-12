// Return a YYYY-MM-DD calendar date using India time, with an optional day offset.
// This avoids UTC toISOString() shifting date inputs around midnight in India.
export const getIndiaDateString = (daysFromToday = 0, referenceDate = new Date()) => {
  const target = new Date(referenceDate.getTime() + Number(daysFromToday || 0) * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(target);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

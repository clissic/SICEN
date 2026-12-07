export const FINE_LOCAL_UTC_OFFSET = "-03:00";

const FINE_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const FINE_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function toFineDatetimeUtc(fineDate, fineTime) {
  const date = String(fineDate ?? "").trim();
  const time = String(fineTime ?? "").trim();
  if (!FINE_DATE_PATTERN.test(date) || !FINE_TIME_PATTERN.test(time)) {
    return null;
  }
  if (!isRealCalendarDay(date)) return null;
  const result = new Date(`${date}T${time}:00${FINE_LOCAL_UTC_OFFSET}`);
  return Number.isNaN(result.getTime()) ? null : result;
}

function isRealCalendarDay(date) {
  const [year, month, day] = date.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

export function fineDatetimeForUpdate(update, current) {
  const hasDate = update?.fine_date !== undefined;
  const hasTime = update?.fine_time !== undefined;
  if (!hasDate && !hasTime) return undefined;
  return toFineDatetimeUtc(
    hasDate ? update.fine_date : current?.fine_date,
    hasTime ? update.fine_time : current?.fine_time
  );
}

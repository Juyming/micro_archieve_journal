function pad(value) {
  return value < 10 ? `0${value}` : `${value}`;
}

function cloneDate(input) {
  return new Date(input.getTime());
}

function parseDateKey(dateKey) {
  const [year, month, day] = `${dateKey}`.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDateKey(input) {
  const date = input instanceof Date ? input : new Date(input);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(input, amount) {
  const date = input instanceof Date ? cloneDate(input) : parseDateKey(input);
  date.setDate(date.getDate() + amount);
  return date;
}

function addDaysKey(dateKey, amount) {
  return formatDateKey(addDays(dateKey, amount));
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function createTimestamp(dateKey, hour, minute) {
  const date = parseDateKey(dateKey);
  date.setHours(hour || 0, minute || 0, 0, 0);
  return date.getTime();
}

function getWeekDates(input) {
  const baseDate = input instanceof Date ? cloneDate(input) : parseDateKey(input || getTodayKey());
  const weekday = baseDate.getDay() === 0 ? 7 : baseDate.getDay();
  const monday = cloneDate(baseDate);
  monday.setDate(baseDate.getDate() - weekday + 1);

  return Array.from({ length: 7 }).map((_, index) => {
    const current = cloneDate(monday);
    current.setDate(monday.getDate() + index);
    return current;
  });
}

function getWeekStart(dateKey) {
  return formatDateKey(getWeekDates(dateKey)[0]);
}

function getWeekEnd(dateKey) {
  return formatDateKey(getWeekDates(dateKey)[6]);
}

function getMonthStart(dateKey) {
  const date = parseDateKey(dateKey);
  date.setDate(1);
  return formatDateKey(date);
}

function getMonthEnd(dateKey) {
  const date = parseDateKey(dateKey);
  date.setMonth(date.getMonth() + 1, 0);
  return formatDateKey(date);
}

function getYearStart(dateKey) {
  const date = parseDateKey(dateKey);
  return `${date.getFullYear()}-01-01`;
}

function getYearEnd(dateKey) {
  const date = parseDateKey(dateKey);
  return `${date.getFullYear()}-12-31`;
}

function shiftMonthKey(dateKey, delta) {
  const date = parseDateKey(dateKey);
  date.setDate(1);
  date.setMonth(date.getMonth() + delta);
  return formatDateKey(date);
}

function getDayDiff(fromKey, toKey) {
  const from = parseDateKey(fromKey).getTime();
  const to = parseDateKey(toKey).getTime();
  return Math.round((to - from) / (24 * 60 * 60 * 1000));
}

function formatMonthTitle(dateKey) {
  const date = parseDateKey(dateKey);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function formatDateLabel(dateKey) {
  const date = parseDateKey(dateKey);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatShortDate(dateKey) {
  const date = parseDateKey(dateKey);
  return `${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
}

function formatTime(input) {
  const date = typeof input === 'number' ? new Date(input) : new Date(input || Date.now());
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getWeekdayLabel(index) {
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index];
}

function formatMonthKey(dateKey) {
  const date = parseDateKey(dateKey);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function buildMonthGrid(anchorKey) {
  const anchor = parseDateKey(anchorKey);
  anchor.setDate(1);
  const month = anchor.getMonth();
  const first = cloneDate(anchor);
  const weekday = first.getDay() === 0 ? 7 : first.getDay();
  first.setDate(first.getDate() - weekday + 1);

  return Array.from({ length: 42 }).map((_, index) => {
    const current = cloneDate(first);
    current.setDate(first.getDate() + index);

    return {
      date: current,
      dateKey: formatDateKey(current),
      day: current.getDate(),
      currentMonth: current.getMonth() === month
    };
  });
}

module.exports = {
  parseDateKey,
  formatDateKey,
  addDays,
  addDaysKey,
  getTodayKey,
  createTimestamp,
  getWeekDates,
  getWeekStart,
  getWeekEnd,
  getMonthStart,
  getMonthEnd,
  getYearStart,
  getYearEnd,
  shiftMonthKey,
  getDayDiff,
  formatMonthTitle,
  formatDateLabel,
  formatShortDate,
  formatTime,
  formatMonthKey,
  getWeekdayLabel,
  buildMonthGrid
};

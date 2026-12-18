export const WEEK_DAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
] as const;

export const SESSION_TIMES = Array.from({ length: 16 }, (_, index) => {
  const hour = 6 + index;
  return { value: hour * 60, label: `${String(hour).padStart(2, "0")}:00` };
});

export function dayLabel(dayOfWeek: number) {
  return WEEK_DAYS.find((day) => day.value === dayOfWeek)?.label ?? "Day";
}

export function timeLabel(startMinutes: number) {
  const match = SESSION_TIMES.find((time) => time.value === startMinutes);
  if (match) return match.label;
  const hour = Math.floor(startMinutes / 60);
  const minute = startMinutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function occupancyText(count: number) {
  if (count === 0) return "No other athletes at this time";
  if (count === 1) return "1 other athlete at this time";
  return `${count} other athletes at this time`;
}

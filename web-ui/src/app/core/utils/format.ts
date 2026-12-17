/** Тривалість для людини: 45 → "45 с", 80 → "1 хв 20 с", 120 → "2 хв" */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const minutes = Math.floor(sec / 60);
  const seconds = sec % 60;
  if (!minutes) return `${seconds} с`;
  return seconds ? `${minutes} хв ${seconds} с` : `${minutes} хв`;
}

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function streakFromDates(createdAts: string[]): number {
  const days = new Set(createdAts.map(dayKey));
  const cursor = new Date();
  if (!days.has(dayKey(cursor.toISOString()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (days.has(dayKey(cursor.toISOString()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function countSince(createdAts: string[], sinceMs: number): number {
  return createdAts.filter((iso) => new Date(iso).getTime() >= sinceMs).length;
}

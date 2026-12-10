export function nowISO() {
  return new Date().toISOString();
}

export function parseDateSafe(value) {
  if (!value) return null;
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function startOfLocalDay(dateInput = new Date()) {
  const d = parseDateSafe(dateInput) || new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function endOfLocalDay(dateInput = new Date()) {
  const d = parseDateSafe(dateInput) || new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function toLocalDateKey(dateInput = new Date()) {
  const d = parseDateSafe(dateInput);
  if (!d) return null;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateInput, days) {
  const d = parseDateSafe(dateInput) || new Date();
  const next = new Date(d.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function addMinutes(dateInput, minutes) {
  const d = parseDateSafe(dateInput) || new Date();
  return new Date(d.getTime() + minutes * 60 * 1000);
}

export function formatShortDate(dateInput) {
  const d = parseDateSafe(dateInput);
  if (!d) return '';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeTime(dateInput, now = new Date()) {
  const d = parseDateSafe(dateInput);
  if (!d) return '';
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatShortDate(d);
}

export function formatDueStatus(nextReviewAt, now = new Date()) {
  if (!nextReviewAt) {
    return { status: 'due', label: 'Due today', daysDiff: 0 };
  }
  const due = parseDateSafe(nextReviewAt);
  if (!due) {
    return { status: 'due', label: 'Due today', daysDiff: 0 };
  }

  const todayStart = startOfLocalDay(now);
  const todayEnd = endOfLocalDay(now);

  if (due < todayStart) {
    const dueStart = startOfLocalDay(due);
    const daysOverdue = Math.max(1, Math.round((todayStart - dueStart) / 86400000));
    return {
      status: 'overdue',
      label: daysOverdue === 1 ? '1 day overdue' : `${daysOverdue} days overdue`,
      daysDiff: -daysOverdue,
    };
  }

  if (due <= todayEnd) {
    return { status: 'due', label: 'Due today', daysDiff: 0 };
  }

  const dueStart = startOfLocalDay(due);
  const daysAhead = Math.max(1, Math.round((dueStart - todayStart) / 86400000));
  return {
    status: 'upcoming',
    label: daysAhead === 1 ? 'In 1 day' : `In ${daysAhead} days`,
    daysDiff: daysAhead,
  };
}

export function getTimeOfDayGreeting(dateInput = new Date()) {
  const hour = dateInput.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatBudget(min: number | null, max: number | null): string {
  if (min == null || max == null) {
    return 'Budget not set';
  }
  const money = (amount: number) => `$${amount.toLocaleString('en-US')}`;
  return `${money(min)}–${money(max)} / month`;
}

export function formatMoveIn(isoDate: string | null): string {
  if (!isoDate) {
    return 'Move-in flexible';
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) {
    return isoDate;
  }
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return `Move-in ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
}

export function formatDistance(km: number | null): string | null {
  if (km == null || Number.isNaN(km)) {
    return null;
  }
  if (km < 1) {
    return 'Under 1 km away';
  }
  return `${Math.round(km)} km away`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

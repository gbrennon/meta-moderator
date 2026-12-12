export type Period = 'daily' | 'weekly' | 'monthly' | 'custom';
export type SourceMode = 'empty' | 'source';

export type PeriodicThreadSettings = {
  enabled: boolean;
  period: Period;
  cron: string;
  titleTemplate: string;
  description: string;
  sourceUrl: string;
  sourceMode: SourceMode;
  maxSourceCharacters: number;
  sticky: boolean;
  lock: boolean;
  flairId: string;
};

export type RenderedPeriodicThread = {
  title: string;
  body?: string;
};

export function validatePeriodicThreadSettings(
  settings: PeriodicThreadSettings
): string | undefined {
  if (!settings.enabled) return undefined;
  if (!settings.titleTemplate.trim()) return 'A title is required.';
  if (settings.period === 'custom' && !settings.cron.trim()) {
    return 'A cron expression is required for custom periods.';
  }
  if (settings.sourceMode === 'source' && !settings.sourceUrl.trim()) {
    return 'A source URL is required when source mode is enabled.';
  }
  if (!Number.isInteger(settings.maxSourceCharacters) || settings.maxSourceCharacters < 1) {
    return 'The source character limit must be a positive integer.';
  }
  return undefined;
}

export function getPeriodKey(period: Period, now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');

  if (period === 'daily') return `${year}-${month}-${day}`;
  if (period === 'monthly') return `${year}-${month}`;

  if (period === 'weekly') {
    const firstDay = new Date(Date.UTC(year, 0, 1));
    const dayOfYear = Math.floor((now.getTime() - firstDay.getTime()) / 86_400_000) + 1;
    const week = Math.ceil((dayOfYear + firstDay.getUTCDay()) / 7);
    return `${year}-W${String(week).padStart(2, '0')}`;
  }

  return `${year}-${month}-${day}`;
}

export function renderPeriodicThread(
  settings: PeriodicThreadSettings,
  now: Date,
  sourceContent?: string
): RenderedPeriodicThread {
  const date = now.toISOString().slice(0, 10);
  const title = settings.titleTemplate.replaceAll('{{date}}', date).trim();
  const description = settings.description.trim();
  const source = sourceContent?.trim() ?? '';
  const body = [description, settings.sourceMode === 'source' && source ? `---\n\n${source}` : '']
    .filter(Boolean)
    .join('\n\n');

  return body ? { title, body } : { title };
}

export function buildIdempotencyKey(
  subredditName: string,
  period: Period,
  periodKey: string
): string {
  return `periodic-thread:${subredditName.toLowerCase()}:${period}:${periodKey}`;
}

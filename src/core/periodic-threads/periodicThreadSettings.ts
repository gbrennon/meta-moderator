import type { Period, PeriodicThreadSettings, SourceMode } from './periodicThreads.ts';

export type PeriodicThreadSettingValues = Record<string, unknown>;

const asString = (value: unknown, fallback: string): string =>
  typeof value === 'string' ? value : fallback;

export function toPeriodicThreadSettings(
  values: PeriodicThreadSettingValues
): PeriodicThreadSettings {
  const periodValue = asString(values.periodicThreadPeriod, 'weekly');
  const sourceModeValue = asString(values.periodicThreadSourceMode, 'empty');
  const sourceLimit = Number(values.periodicThreadMaxSourceCharacters ?? 4000);

  return {
    enabled: values.periodicThreadsEnabled === true,
    period: ['daily', 'weekly', 'monthly', 'custom'].includes(periodValue)
      ? (periodValue as Period)
      : 'weekly',
    cron: asString(values.periodicThreadCron, '0 12 * * 1'),
    titleTemplate: asString(
      values.periodicThreadTitle,
      'What are you working on? {{date}}'
    ),
    description: asString(values.periodicThreadDescription, ''),
    sourceUrl: asString(values.periodicThreadSourceUrl, ''),
    sourceMode: sourceModeValue === 'source' ? ('source' as SourceMode) : 'empty',
    maxSourceCharacters:
      Number.isInteger(sourceLimit) && sourceLimit > 0 ? sourceLimit : 4000,
    sticky: values.periodicThreadSticky !== false,
    lock: values.periodicThreadLock === true,
    flairId: asString(values.periodicThreadFlairId, ''),
  };
}

export function cronForPeriodicThread(settings: PeriodicThreadSettings): string {
  if (settings.period === 'custom') return settings.cron;
  if (settings.period === 'daily') return '0 12 * * *';
  if (settings.period === 'monthly') return '0 12 1 * *';
  return '0 12 * * 1';
}

import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, reddit, redis, scheduler, settings } from '@devvit/web/server';
import type { TaskRequest } from '@devvit/scheduler';
import {
  runPeriodicThreadJob,
  type PeriodicThreadJobResult,
} from '../core/periodic-threads/periodicThreadJob.ts';
import {
  cronForPeriodicThread,
  toPeriodicThreadSettings,
} from '../core/periodic-threads/periodicThreadSettings.ts';
import { validatePeriodicThreadSettings } from '../core/periodic-threads/periodicThreads.ts';

export const periodicMenu = new Hono();
export const periodicCron = new Hono();
const scheduleKey = 'periodic-thread:schedule-id';
const sourceTimeoutMs = Number(process.env.PERIODIC_THREAD_SOURCE_TIMEOUT_MS ?? 10_000);

async function getSettings() {
  return toPeriodicThreadSettings(
    await settings.getAll<Record<string, unknown>>()
  );
}

async function scheduleCurrentConfiguration() {
  const configuration = await getSettings();
  const validationError = validatePeriodicThreadSettings(configuration);
  if (configuration.enabled && validationError) {
    throw new Error(validationError);
  }

  const existingScheduleId = await redis.get(scheduleKey);
  if (existingScheduleId) await scheduler.cancelJob(existingScheduleId);
  await redis.del(scheduleKey);

  if (!configuration.enabled) return { enabled: false };

  const scheduleId = await scheduler.runJob({
    name: 'periodic-thread',
    cron: cronForPeriodicThread(configuration),
  });
  await redis.set(scheduleKey, scheduleId);
  return { enabled: true, cron: cronForPeriodicThread(configuration) };
}

periodicMenu.post('/update-periodic-thread-schedule', async (c) => {
  try {
    const schedule = await scheduleCurrentConfiguration();
    return c.json<UiResponse>(
      { showToast: schedule.enabled ? `Periodic thread scheduled: ${schedule.cron}` : 'Periodic threads disabled.' },
      200
    );
  } catch (error) {
    return c.json<UiResponse>(
      { showToast: `Periodic thread schedule failed: ${error instanceof Error ? error.message : 'unknown error'}` },
      200
    );
  }
});

periodicMenu.post('/show-periodic-thread-configuration', async (c) => {
  const configuration = await getSettings();
  return c.json<UiResponse>(
    {
      showToast: configuration.enabled
        ? `Enabled ${configuration.period} thread: ${configuration.titleTemplate}`
        : 'Periodic threads are disabled.',
    },
    200
  );
});

async function fetchSource(url: string): Promise<string> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(sourceTimeoutMs),
    headers: { accept: 'text/plain, text/html, application/json, application/xml' },
  });
  if (!response.ok) throw new Error(`Source returned HTTP ${response.status}.`);
  return response.text();
}

function resultMessage(result: PeriodicThreadJobResult): string {
  if (result.status === 'created') return `Created periodic thread ${result.postId}.`;
  if (result.status === 'duplicate') return 'Periodic thread already created for this period.';
  if (result.status === 'disabled') return 'Periodic threads are disabled.';
  return result.message;
}

periodicCron.post('/periodic-thread', async (c) => {
  const request = await c.req.json<TaskRequest<{ now?: string }>>();
  const configuration = await getSettings();
  const result = await runPeriodicThreadJob({
    subredditName: context.subredditName,
    settings: configuration,
    now: request.data?.now ? new Date(request.data.now) : new Date(),
    claim: async (key) =>
      (await redis.set(key, 'pending', {
        nx: true,
        expiration: new Date(Date.now() + 86_400_000 * 2),
      })) === 'OK',
    release: async (key) => {
      await redis.del(key);
    },
    complete: async (key, postId) => {
      await redis.set(key, JSON.stringify({ postId, completedAt: new Date().toISOString() }));
    },
    fetchSource,
    submitPost: async ({ title, body, flairId }) => {
      const post = await reddit.submitPost({
        subredditName: context.subredditName,
        title,
        text: body ?? '',
        ...(flairId ? { flairId } : {}),
      });
      return { id: post.id };
    },
    moderatePost: async (postId, actions) => {
      const post = await reddit.getPostById(postId as `t3_${string}`);
      if (actions.sticky) await post.sticky(1);
      if (actions.lock) await post.lock();
    },
  });

  console.log(JSON.stringify({ event: 'periodic_thread_run', subreddit: context.subredditName, result }));
  return c.json<UiResponse>({ showToast: resultMessage(result) }, 200);
});

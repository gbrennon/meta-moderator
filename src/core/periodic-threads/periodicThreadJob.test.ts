import test from 'node:test';
import assert from 'node:assert/strict';
import { runPeriodicThreadJob } from './periodicThreadJob.ts';
import type { PeriodicThreadSettings } from './periodicThreads.ts';

const settings: PeriodicThreadSettings = {
  enabled: true,
  period: 'weekly',
  cron: '0 12 * * 1',
  titleTemplate: 'Weekly work thread {{date}}',
  description: 'Tell us what you are working on.',
  sourceUrl: 'https://forum.example.test/feed',
  sourceMode: 'source',
  maxSourceCharacters: 100,
  sticky: true,
  lock: true,
  flairId: 'flair-id',
};

const makeDeps = (sourceContent = 'Source update') => {
  const calls: string[] = [];
  let claimed = false;
  return {
    calls,
    deps: {
      claim: async () => {
        calls.push('claim');
        if (claimed) return false;
        claimed = true;
        return true;
      },
      release: async () => {
        calls.push('release');
        claimed = false;
      },
      complete: async (key: string, postId: string) => {
        calls.push(`complete:${key}:${postId}`);
      },
      fetchSource: async (url: string) => {
        calls.push(`fetch:${url}`);
        return sourceContent;
      },
      submitPost: async (input: { title: string; body?: string; flairId?: string }) => {
        calls.push(`submit:${input.title}:${input.body ?? ''}:${input.flairId ?? ''}`);
        return { id: 't3_created' };
      },
      moderatePost: async (postId: string, actions: { sticky: boolean; lock: boolean }) => {
        calls.push(`moderate:${postId}:${actions.sticky}:${actions.lock}`);
      },
    },
  };
};

void test('creates one source-populated thread and applies moderation actions', async () => {
  const { deps, calls } = makeDeps();
  const result = await runPeriodicThreadJob({
    subredditName: 'rust',
    settings,
    now: new Date('2026-01-05T12:00:00Z'),
    ...deps,
  });

  assert.deepEqual(result, { status: 'created', postId: 't3_created' });
  assert.deepEqual(calls, [
    'claim',
    'fetch:https://forum.example.test/feed',
    'submit:Weekly work thread 2026-01-05:Tell us what you are working on.\n\n---\n\nSource update:flair-id',
    'complete:periodic-thread:rust:weekly:2026-W02:t3_created',
    'moderate:t3_created:true:true',
  ]);
});

void test('does not create a duplicate thread for a claimed period', async () => {
  const { deps } = makeDeps();
  await deps.claim();
  const result = await runPeriodicThreadJob({
    subredditName: 'rust',
    settings: { ...settings, sourceMode: 'empty', sourceUrl: '' },
    now: new Date('2026-01-05T12:00:00Z'),
    ...deps,
  });
  assert.deepEqual(result, { status: 'duplicate' });
});

void test('releases the period when source fetching fails', async () => {
  const { deps, calls } = makeDeps();
  deps.fetchSource = async () => {
    calls.push('fetch-failed');
    throw new Error('source unavailable');
  };
  const result = await runPeriodicThreadJob({
    subredditName: 'rust',
    settings,
    now: new Date('2026-01-05T12:00:00Z'),
    ...deps,
  });
  assert.deepEqual(result, { status: 'failed', message: 'source unavailable' });
  assert.deepEqual(calls, ['claim', 'fetch-failed', 'release']);
});

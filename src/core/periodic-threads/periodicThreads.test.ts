import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIdempotencyKey,
  getPeriodKey,
  renderPeriodicThread,
  validatePeriodicThreadSettings,
  type PeriodicThreadSettings,
} from './periodicThreads.ts';

const baseSettings = (): PeriodicThreadSettings => ({
  enabled: true,
  period: 'weekly',
  cron: '',
  titleTemplate: 'What are you working on? {{date}}',
  description: 'Share your progress.',
  sourceUrl: '',
  sourceMode: 'empty',
  maxSourceCharacters: 4000,
  sticky: true,
  lock: false,
  flairId: '',
});

void test('validates an enabled periodic thread with a title', () => {
  assert.equal(validatePeriodicThreadSettings(baseSettings()), undefined);
});

void test('requires a cron expression for custom periods', () => {
  const settings = { ...baseSettings(), period: 'custom' as const };
  assert.equal(
    validatePeriodicThreadSettings(settings),
    'A cron expression is required for custom periods.'
  );
});

void test('requires a source URL in source mode', () => {
  const settings = { ...baseSettings(), sourceMode: 'source' as const };
  assert.equal(
    validatePeriodicThreadSettings(settings),
    'A source URL is required when source mode is enabled.'
  );
});

void test('renders an empty thread with the title and optional description', () => {
  const rendered = renderPeriodicThread(baseSettings(), new Date('2026-01-05T12:00:00Z'));
  assert.deepEqual(rendered, {
    title: 'What are you working on? 2026-01-05',
    body: 'Share your progress.',
  });
});

void test('renders fetched content exactly once into the thread body', () => {
  const settings = { ...baseSettings(), sourceMode: 'source' as const };
  const rendered = renderPeriodicThread(
    settings,
    new Date('2026-01-05T12:00:00Z'),
    'Rust contributors are working on compiler improvements.'
  );
  assert.equal(
    rendered.body,
    'Share your progress.\n\n---\n\nRust contributors are working on compiler improvements.'
  );
});

void test('calculates stable period keys', () => {
  const date = new Date('2026-01-05T12:00:00Z');
  assert.equal(getPeriodKey('daily', date), '2026-01-05');
  assert.equal(getPeriodKey('weekly', date), '2026-W02');
  assert.equal(getPeriodKey('monthly', date), '2026-01');
});

void test('builds an idempotency key from subreddit and period', () => {
  assert.equal(
    buildIdempotencyKey('rust', 'weekly', '2026-W02'),
    'periodic-thread:rust:weekly:2026-W02'
  );
});

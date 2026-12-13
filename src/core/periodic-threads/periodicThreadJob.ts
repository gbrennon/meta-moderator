import {
  buildIdempotencyKey,
  getPeriodKey,
  renderPeriodicThread,
  validatePeriodicThreadSettings,
  type PeriodicThreadSettings,
} from './periodicThreads.ts';

export type PeriodicThreadJobResult =
  | { status: 'disabled' }
  | { status: 'duplicate' }
  | { status: 'created'; postId: string }
  | { status: 'failed'; message: string };

type PostInput = { title: string; body?: string; flairId?: string };

type PeriodicThreadJobDependencies = {
  claim: (key: string) => Promise<boolean>;
  release: (key: string) => Promise<void>;
  complete: (key: string, postId: string) => Promise<void>;
  fetchSource: (url: string) => Promise<string>;
  submitPost: (input: PostInput) => Promise<{ id: string }>;
  moderatePost: (postId: string, actions: { sticky: boolean; lock: boolean }) => Promise<void>;
};

export async function runPeriodicThreadJob({
  subredditName,
  settings,
  now,
  claim,
  release,
  complete,
  fetchSource,
  submitPost,
  moderatePost,
}: PeriodicThreadJobDependencies & {
  subredditName: string;
  settings: PeriodicThreadSettings;
  now: Date;
}): Promise<PeriodicThreadJobResult> {
  if (!settings.enabled) return { status: 'disabled' };

  const validationError = validatePeriodicThreadSettings(settings);
  if (validationError) return { status: 'failed', message: validationError };

  const periodKey = getPeriodKey(settings.period, now);
  const idempotencyKey = buildIdempotencyKey(subredditName, settings.period, periodKey);
  if (!(await claim(idempotencyKey))) return { status: 'duplicate' };

  try {
    let sourceContent: string | undefined;
    if (settings.sourceMode === 'source') {
      sourceContent = (await fetchSource(settings.sourceUrl)).slice(
        0,
        settings.maxSourceCharacters
      );
    }

    const rendered = renderPeriodicThread(settings, now, sourceContent);
    const post = await submitPost({
      title: rendered.title,
      ...(rendered.body ? { body: rendered.body } : {}),
      ...(settings.flairId.trim() ? { flairId: settings.flairId.trim() } : {}),
    });
    await complete(idempotencyKey, post.id);
    await moderatePost(post.id, { sticky: settings.sticky, lock: settings.lock });
    return { status: 'created', postId: post.id };
  } catch (error) {
    await release(idempotencyKey);
    return {
      status: 'failed',
      message: error instanceof Error ? error.message : 'Periodic thread failed.',
    };
  }
}

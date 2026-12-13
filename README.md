# Meta Moderator

![Original pixel-art moderator guide holding a checklist and shield](assets/meta-moderator-guide.png)

Meta Moderator is a moderator-only Reddit Devvit tool for cleaning up comment discussions directly from Reddit. From a comment or post, a moderator can open a guided form to remove comments, lock comments, or do both across the selected thread or post.

## Features

- **Mop comments** removes and/or locks the selected comment and its descendants.
- **Mop post comments** removes and/or locks comments in the selected post.
- The form can skip distinguished comments.
- The form refuses submissions where neither remove nor lock is selected.
- The actions require moderator permissions and operate only in the current subreddit context.

## Safe-use notes

Remove and lock actions affect Reddit content. Review the selected target and every option before confirming a moderation action. Use **Skip distinguished comments** when distinguished comments should be preserved.

## Requirements

- Reddit moderator access for the subreddit being managed
- The Devvit CLI
- Node.js `>=24.0.0`
- A development subreddit configured in `devvit.json`: `meta_moderator_dev`

## Local development

```bash
npm install
npm run dev
npm run test:types
npm run lint
npm run test:unit
npm run build
```

Run the development and test commands from the repository root. `npm run dev` starts the Devvit playtest for the configured development subreddit.

## Usage

From a Reddit comment's context menu, choose **Mop comments**. From a post's context menu, choose **Mop post comments**. The guided form contains:

- **Target ID**: the selected comment or post identifier, filled by Reddit
- **Remove comments**: remove the selected comments
- **Lock comments**: lock the selected comments
- **Skip distinguished comments**: leave distinguished comments unchanged

Select at least one action, review the target and options, and confirm the form. Comment actions traverse the selected comment and its descendants. Post actions traverse comments in the selected post.

## Permissions and data

The app requests only `reddit: true`. It reads the selected Reddit target, subreddit context, current user, moderator permissions, and the comments needed for the requested action. This repository has no external service, account signup, analytics, or developer-managed persistent data.

Reddit and Devvit may process platform data as part of providing their services. See Reddit's policies for platform-level processing.

## Deployment and public listing

`npm run deploy` runs the type check and lint, then uploads a version to Reddit. The existing `npm run launch` command uploads and then runs the repository's unqualified `devvit publish` command.

For a public Reddit App Directory submission, run the explicit public command after deployment:

```bash
npm run deploy
npx devvit publish --public
```

## Periodic Threads

Moderators can configure recurring megathreads from the subreddit installation settings:

1. Enable **Periodic threads**.
2. Choose daily, weekly, monthly, or custom cron scheduling.
3. Set a title template and optional description.
4. Leave source mode disabled for an empty discussion thread, or select **Fetch source once** and provide an HTTP(S) URL. The source is fetched once when the scheduled job runs and included in that thread.
5. Use **Update periodic thread schedule** from the subreddit moderator menu after changing settings.

The feature stores an idempotency key in Redis for each subreddit and period, so retries do not create duplicate threads. Deployment-level source timeout can be configured with `PERIODIC_THREAD_SOURCE_TIMEOUT_MS`; subreddit-specific behavior remains in Devvit installation settings.

Publication still requires Reddit app review and approval. After approval, moderators install Meta Moderator from the Reddit App Directory. Developers can download the public source from [Codeberg](https://codeberg.org/gbrennon/meta-moderator).

## Support and policy links

- [Source repository](https://codeberg.org/gbrennon/meta-moderator)
- [Terms of Service](https://codeberg.org/gbrennon/meta-moderator/src/branch/main/terms.md)
- [Privacy Policy](https://codeberg.org/gbrennon/meta-moderator/src/branch/main/privacy.md)
- [Issue tracker](https://codeberg.org/gbrennon/meta-moderator/issues)

## Project structure

- `src/index.ts` creates the Hono server and mounts the API, menu, form, and trigger route modules.
- `src/core/nuke.ts` traverses comments, checks subreddit and moderator permissions, and performs remove/lock actions.
- `src/routes/menu.ts` handles comment and post context-menu requests and builds the guided forms.
- `src/routes/forms.ts` validates form submissions and dispatches comment or post moderation actions.
- `src/routes/api.ts` is the API route module reserved for app API endpoints.
- `src/routes/triggers.ts` handles the app-install trigger.

## License

Meta Moderator is distributed under the BSD-3-Clause license.

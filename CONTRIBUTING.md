# Contributing

## Branches

- `dev` is where work goes. Every pull request goes into `dev`.
- `main` is the untouched starter. Leave it alone.
- Make one branch per issue, in your fork. Name it after the issue, for example `issue-1-pay-summary`.
- Start each branch from the latest `dev`.

## Keep your fork in sync

Other work may reach `dev` while you work. Get it before you start a new branch.

Once, after you clone your fork:

```sh
git remote add upstream https://github.com/DevJom/hris-analytics-challenge-2.git
```

Before each new branch:

```sh
git fetch upstream
git checkout dev
git merge --ff-only upstream/dev
git push origin dev
git checkout -b issue-1-pay-summary
```

## Commits

- Make small commits that each do one thing.
- Write the message in the present tense, for example `Add pay summary endpoint`.
- Do not commit secrets, `.env` files or generated files.

## Pull requests

- Open one pull request per issue, from your fork into `dev` of `DevJom/hris-analytics-challenge-2`.
- Start the title with your GitHub username, for example `[your-username] Issue 1: Pay summary per pay period`.
- Link the issue with `Refs #1`. Do not use `Closes`, `Fixes` or `Resolves`, because they close the issue for everyone.
- Fill in every section of the pull request template.
- Make sure CI passes. On your first pull request, the checks wait until the maintainer allows them to run.
- Add screenshots for any change you can see in the browser.
- Update the docs in `docs/` and the README when you change how something works.
- Only the maintainer merges.

## Before you push

Run these in `api/` and in `web/`:

```sh
npm run lint
npm run typecheck
npm test
```

## Tests

- Add tests for new logic, especially anything about money or dates.
- API tests are in `api/test/`. Web tests are in `web/test/`.

## Database changes

- Change `api/prisma/schema.prisma`.
- Point `api/.env` at `localhost:5433`, as in the README section "Run the API outside Docker".
- In `api/`, run `npx prisma migrate dev --name <short-name>` to make a migration.
- Commit the new folder in `api/prisma/migrations/`.
- The API applies migrations when it starts.

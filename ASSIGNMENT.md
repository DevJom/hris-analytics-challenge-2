# Assignment

Thank you for taking this test. It should feel like a few days of real work on a real team.

You get an HR system for Kalinaw Support Services, a made-up company with 100 employees. It already has sign-in, an employee list and a lot of data. Your job is to work through a set of GitHub issues.

## Time

You have **3 days** from when you receive the link.

If you run out of time, open a draft pull request with what you have and a list of what is left.

## Getting started

1. Fork the repo: <https://github.com/DevJom/hris-analytics-challenge-2>. Your fork and your pull requests are public.
2. Clone your fork and follow [README.md](README.md) to set it up.

## The issues

The issues are in the main repo: <https://github.com/DevJom/hris-analytics-challenge-2/issues>

| Issue | Required? |
|---|---|
| 1. Pay summary per pay period | Required |
| 2. Payroll page with export | Bonus |
| 3. Team performance dashboard | Required |
| 4. Goal tracking | Required |
| 5. Protect employee personal info | Required |
| 6. Make the Docker setup production-ready | Required |

Do the required issues first. Do the bonus issue if you have time.

## How to work

- Make **one branch and one pull request per issue**. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Make each branch in your fork, from the latest `dev`.
- Open each pull request into `dev` of `DevJom/hris-analytics-challenge-2`.
- Start the pull request title with your GitHub username, for example `[your-username] Issue 1: Pay summary per pay period`.
- Link the issue with `Refs #1` (use the issue's number). **Do not use `Closes`, `Fixes` or `Resolves`.** Those words would close the issue for every candidate.
- Fill in every section of the pull request template.
- Keep CI green. Your first pull request's checks wait until the maintainer allows them to run. Run lint, type check and tests on your machine in the meantime.
- Update the docs when you change how something works.
- Only the maintainer merges. You cannot merge, and you don't need to. Pull requests may be closed after review without being merged. That is normal.

## Using AI

You may use any AI tools you like. We expect you to.

In every pull request, fill in **How I used AI**:

- Which tools you used.
- Your main prompts.
- What the AI got wrong.
- What you changed by hand.
- How you checked the result.

We care more about how you check and correct AI output than about how much code it wrote.

## Anything else you find

This is an existing codebase, written by other people. If you see something else that is wrong, risky or slow, you are welcome to fix it or write it down. Use a separate pull request, or a note in a related one. Explain what you found and why it matters.

## What we look at

- How you use AI, and how you check its work.
- Whether the numbers are right. Closed payslips are the source of truth for pay.
- Backend design, query speed and tests.
- Frontend clarity, including loading, empty and error states.
- Security and handling of personal information.
- Docker and setup.
- Pull request quality: linked issues, clear descriptions, clean commits and updated docs.

## When you are done

Send DevJom the links to your pull requests. We will run them on our own machine by following your README.

After that, we may invite you to an optional 20-minute call. You will walk us through one pull request and make a small change live, with AI.

## Questions

If something in an issue is unclear, make a reasonable choice and write it down in the pull request. That is part of the work.

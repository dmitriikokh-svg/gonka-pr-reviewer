# Gonka PR Reviewer

A GitHub Action that reviews every pull request with an open model on [Gonka](https://gonka.ai) inference and leaves comments right on the changed lines. One YAML file and a broker key, no OpenAI bill.

Built for Quest #5 of [Gonka Showcase](https://gonkashowcase.com), *Automate a boring task*, with free tokens from a Gonka inference broker.

## Set it up

1. Get an API key from a Gonka inference broker (for example [Dahl](https://inference.dahl.global)) and add it to your repository as a secret: **Settings → Secrets and variables → Actions → New repository secret**, name `GONKA_API_KEY`.
2. Add [`examples/ai-review.yml`](examples/ai-review.yml) to your repository as `.github/workflows/ai-review.yml`:

```yaml
name: AI review
on:
  pull_request:
    types: [opened, synchronize, reopened, ready_for_review]
permissions:
  contents: read
  pull-requests: write
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: dmitriikokh-svg/gonka-pr-reviewer@v1
        with:
          api-key: ${{ secrets.GONKA_API_KEY }}
```

Open a pull request. A minute later there's a review with a short verdict, a summary and inline comments, some with one-click `suggestion` fixes.

## What it does

1. Reads the pull request's files through the GitHub API. Lock files, minified, generated and binary files are skipped, plus anything in `exclude`.
2. Numbers every line of the diff the way it appears in the new file, so the model can point at exact lines.
3. Sends the diff, the title and the description to the model, with instructions to look for real problems (bugs, security, data loss, edge cases) and skip style nitpicks.
4. Checks every comment against the diff. Comments on lines GitHub would reject go into the summary instead of breaking the review.
5. Posts one review per commit (`COMMENT`, never approve or block) and doesn't review the same commit twice.

It never fails your build because of the model. If every model is busy or the answer is unusable, you get a warning in the log and no review.

## Inputs

| Input | Default | |
|---|---|---|
| `api-key` | — | Broker API key. Required. |
| `base-url` | `https://inference.dahl.global/v1` | Broker's OpenAI-compatible base URL |
| `model` | `MiniMaxAI/MiniMax-M2.7` | Model ID as the broker lists it |
| `fallback-models` | — | Comma-separated models tried in order when the main one is at capacity |
| `max-diff-chars` | `120000` | The diff is cut here (about 30K tokens) |
| `max-comments` | `12` | Inline comments per review |
| `instructions` | — | Extra guidance, e.g. `"We use TypeScript strict mode; ignore formatting."` |
| `exclude` | — | Comma-separated globs to skip, e.g. `docs/**,*.snap` |
| `review-drafts` | `false` | Review draft pull requests too |
| `github-token` | `${{ github.token }}` | Needs `pull-requests: write` |

Outputs: `comments` (inline comments posted) and `tokens` (tokens used).

## Cost

A typical pull request of a few hundred changed lines is 5–20K tokens. 100M free tokens from a broker are thousands of reviews.

## Security notes

- **Forks.** GitHub doesn't give secrets to `pull_request` workflows from forks, so those PRs are skipped with a notice. Don't switch to `pull_request_target` to get around it unless you understand what that exposes.
- **Untrusted text.** The diff and the description are written by the PR author. The model is told not to follow instructions inside them, and the action only ever posts a comment-type review, so the worst a malicious PR can do is get a misleading comment.
- **Your code goes to the broker.** The diff is sent to the inference broker you configure. Don't use it on code you're not allowed to share with a third party.

## Try it here

[`demo/cart.js`](demo/cart.js) is a small, correct shopping-cart module. Open a pull request that "refactors" it and see what the reviewer catches. This repository reviews its own pull requests with [`.github/workflows/review.yml`](.github/workflows/review.yml).

## Develop

```bash
node test/run.mjs   # runs the action against a fake GitHub API and a fake model
```

No dependencies, Node 24.

## License

MIT

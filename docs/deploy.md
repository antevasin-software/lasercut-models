# Deploying the app

Status: built (2 December 2026). Not yet deployed anywhere.

The app runs on any host that runs Node 22.18 or later (Railway, Render, Fly, a
small VPS). The 3D design, checks, cutting files and saving all happen in the
browser; the server only serves the built files and the two Claude features
(the sketch reader and "describe a change"), which need the Anthropic API key.

## How it runs

- `npm run build` type-checks and builds the app into `dist/`.
- `npm start` runs `server/prod.ts`: plain Node, no framework. Node strips the
  TypeScript types itself, so the Claude routes are the same code the dev
  server uses. It listens on `PORT` (8080 if unset) on all interfaces.
- It serves `dist/`: built assets (`dist/assets/`, named by their content) are
  cached for good, `index.html` is never cached, and any address without a file
  extension gets `index.html`. Nothing outside `dist/` is served.
- `POST /api/read-sketch` and `POST /api/describe-change` go through the guard
  first, before the request body is read.

## The guard (`server/guard.ts`)

A public site with the API key on it would let anyone spend it, so:

- **Passcode.** Set `CLAUDE_PASSCODE`. The app asks for it the first time
  someone uses a Claude feature and keeps it in that browser. Without a
  passcode set, the production server keeps Claude off (it says so), even with
  a key. Ten wrong passcodes from one visitor in an hour turn them away for the
  rest of the hour.
- **Per visitor:** `CLAUDE_LIMIT_PER_HOUR` requests an hour (default 10).
- **Whole site:** `CLAUDE_LIMIT_PER_DAY` requests in any 24 hours (default 100).
  One sketch read is roughly a few pence; check current pricing for the model in
  `server/claude.ts`.
- The counts are in memory, so a restart clears them. The daily limit is the
  backstop; the last line is a monthly spending limit on the key itself, set in
  the Anthropic console. Set one.
- Visitors are told apart by IP address. Behind a proxy, as on Railway, that
  comes from `X-Real-IP` or the last `X-Forwarded-For` entry (the one the proxy
  added). Set `BEHIND_PROXY=false` when the server faces the internet directly.
  If a host's proxy sets neither, everyone shares one per-visitor count, which
  only makes the limit stricter.

The dev server uses the same guard, with the passcode optional: put
`CLAUDE_PASSCODE` in `.env.local` to try it locally.

## Railway

1. Push `main` to GitHub.
2. New project, deploy from the GitHub repo, branch `main`. Railway sees
   `package.json` and runs `npm ci`, `npm run build`, then `npm start`.
3. Variables: `ANTHROPIC_API_KEY`, `CLAUDE_PASSCODE`, and optionally
   `CLAUDE_LIMIT_PER_HOUR` and `CLAUDE_LIMIT_PER_DAY`. Railway sets `PORT`.
4. Generate a domain under the service's networking settings.
5. The deploy log says whether Claude is on and with what limits, e.g.
   `Serving on port 8080. Claude: on, 10 requests per visitor per hour, 100 per day for the site.`

Without `ANTHROPIC_API_KEY` or `CLAUDE_PASSCODE` everything but the two Claude
features still works; those say they are not set up.

## Not done

- Accounts or per-person limits: one passcode for everyone who has it.
- Limits that survive a restart, or that span several server instances. With
  one instance, as here, this is fine.

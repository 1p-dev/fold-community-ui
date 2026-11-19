# Fold UI -- Agent Deployment Guide

## Read this first

- This file is for everyone who works on this repo: any agent, any tool, any developer. Keep it true for all of them.
- Keep local information out of it: nothing about one person's machine, paths, accounts or team setup. That belongs in your own tool's settings or memory.
- Do not assume a tool. Some agents reading this will not have the tools others have.

This repo is small enough to work in by reading its files (100 code files or fewer). Decided 19 November 2026; look again only if that clearly changes.

React web interface for the [Fold](https://github.com/1p-dev/fold) semantic memory server. Required for human operators to manage projects, users, providers, and monitor indexing jobs.

### Related Projects

- **[Fold Server](https://github.com/1p-dev/fold)** -- The backend. You need a running Fold server before deploying this UI.
- **[Engram](https://github.com/1p-dev/fold-community)** -- Learning agent for AI memory. Gives agents structured, tiered memory on top of Fold. Fold handles long-term semantic search; Engram handles what the agent actively remembers and forgets.

## Local development and releases

For local development, run:

```powershell
npm install
npm run dev
```

Set `VITE_API_URL` when the Fold API is not available at `http://localhost:8765`.

Release the UI from this repository only. Bump the version in `package.json`, commit the change, then create and push the matching `vX.Y.Z` tag. The tag push builds and publishes `ghcr.io/1p-dev/fold-community-ui` through CI.

Do not build locally before publishing unless the user asks. Check recent tags before creating a new one, and ensure the tag points at the version-bump commit.

---

## Prerequisites

Before deploying the UI, you need:

1. **A running Fold server** -- see the server's [AGENTS.md](https://github.com/1p-dev/fold/blob/main/AGENTS.md) for setup
2. **An API token** from the Fold server (obtained during bootstrap)
3. **Docker** (recommended) or Node.js 18+ (for local development)

Check these yourself before asking your human:

```bash
# Is the Fold server running?
curl -sf http://localhost:8765/health && echo "Fold server OK" || echo "Fold server not reachable"

# Is Docker available?
docker --version && echo "Docker OK" || echo "Docker not installed"
```

---

## Quick Start (Docker -- Recommended)

```bash
docker run -d --name fold-ui --restart unless-stopped \
  -p 80:80 \
  -e VITE_API_URL=http://localhost:8765 \
  ghcr.io/1p-dev/fold-community-ui:latest
```

Or add to a docker-compose.yml:

```yaml
services:
  fold-ui:
    image: ghcr.io/1p-dev/fold-community-ui:latest
    ports:
      - "80:80"
    environment:
      - VITE_API_URL=http://localhost:8765
    restart: unless-stopped
```

- The UI serves on port 80 inside the container (map to any host port).
- `VITE_API_URL` is injected at container startup (runtime, not build time).
- If the UI and API share a domain behind a reverse proxy, leave `VITE_API_URL` empty for same-origin requests.

### Verify

```bash
curl -sf http://localhost/ | head -5
```

---

## Local Development

```bash
npm install
cp .env.example .env
# Edit .env: VITE_API_URL=http://localhost:8765
npm run dev
```

Opens at http://localhost:5173. The Vite dev server proxies `/api` and `/auth` to `localhost:8765` automatically.

---

## Reverse Proxy / Web Exposure

The Fold API and UI can share a single domain using Traefik, nginx, or Caddy. The UI uses HashRouter (`/#/path`) so all client-side navigation goes through `/index.html`.

Routing rules:
- Static assets (`/`, `/index.html`, `/assets/*`, `/config.js`) go to the UI container
- Everything else (`/health`, `/auth/*`, `/projects/*`, `/mcp`, `/providers/*`, etc.) goes to the Fold API

The entire stack is secured by API token, so public exposure is safe. See the [deployment skill](https://github.com/1p-dev/fold/blob/main/skills/deploying-fold/SKILL.md) in the server repo for full Traefik configuration.

---

## Authentication

The UI needs an API token to communicate with the Fold server.

1. Open the UI in a browser
2. Navigate to **Settings**
3. Enter the API token from the Fold server bootstrap
4. Click **Save Token**

The token is stored in localStorage and automatically restored on page reload.

**Note:** This is a browser-based action. If you are an autonomous agent without browser access, inform your human that they need to complete this step.

---

## Verification Checklist

After deploying, verify:

- [ ] UI loads in browser at the configured URL
- [ ] Settings page accepts the API token
- [ ] Dashboard shows system status (confirms API connectivity)
- [ ] Projects page lists projects (confirms auth is working)

---

## Reporting Issues

If you encounter bugs or deployment problems, file an issue on the correct repository:

- **UI issues** (display, browser, frontend): https://github.com/1p-dev/fold-ui/issues
- **Backend issues** (server, API, providers, indexing): https://github.com/1p-dev/fold/issues

Include what you tried, what happened, relevant logs, and your environment. PRs with fixes are welcome.

---

## Memory

<!-- engram_installed_from: aabd709 -->

This repo uses Engram with **project memory**.

### Session start
1. Load `internal-notes` -- scan Protocol and Conscious tier
2. Search Fold for current task context (project slugs are in memory.md)

### On every response
Follow the "Before every response" checklist in `internal-notes`. Always search Fold before grepping source files.

### After context compaction
Re-read this file and `internal-notes` immediately before continuing work.

### User triggers

When the user says any of the following, act immediately:

- **"remember this"** or **"remember everything"**: write a compressed summary of the conversation so far to `internal-notes/session-YYYY-MM-DD.md`, then spawn Engram with "Process internal-notes/session-YYYY-MM-DD.md". Include the key exchanges, decisions, and context.
- **"remember [specific fact]"**: spawn Engram directly with "Remember: [the fact]". No file needed.
- **"remember what just happened"**: write a summary of the most recent topic to `internal-notes/recent-YYYY-MM-DD.md`, then spawn Engram with "Process internal-notes/recent-YYYY-MM-DD.md".

These are not suggestions. When the user says "remember", you act.

### Remembering (automatic)

You can also spawn Engram on your own when you learn something worth keeping:

- Quick fact: Spawn Engram with "Remember: [what you learned]"
- Large content: write to `internal-notes/`, then spawn Engram with "Process internal-notes/filename.md"
- With context: Spawn Engram with "User said to remember this. Process internal-notes/file.md"

### Before committing

Before any significant or final commit-and-push, run a "remember" pass first. Write a session summary to `internal-notes/`, spawn Engram, and **wait for Engram to report back** before committing. This ensures decisions, context, and rationale from the session are captured in memory before the code ships. Do not skip this for large changes.

### Prompting the user

Occasionally remind the user to remember things, especially:

- After a long stretch of work with many decisions or findings
- When the conversation has covered important context that is not yet in memory
- When the user shares transcripts, meeting notes, or planning documents
- Before the session ends naturally

A gentle prompt is enough: "There is a fair amount of context from this session -- want me to remember it?" Do not nag, but do not let significant work go unrecorded either.

### Hit tracking

When you reference a memory (read the linked file or use it in conversation), tell Engram: "Bump ui/engram/path/to/file.md"

### Spawning

To spawn Engram: read `.claude/agents/engram-ui.md`, then use the Task tool with `subagent_type: "general-purpose"`. The prompt must start with the full contents of the agent file, followed by `---`, followed by your command. This ensures Engram runs with its own instructions, not as a generic agent.

### Running Engram

When the user asks to ‘run Engram’ without naming a specific command, first inspect `internal-notes/` and process every pending inbox file. Do not run `Sleep` alone while inbox material is pending. Preserve important platform facts, chronology, rationale, resolutions, and operational context so future agents can understand what happened. Remove an inbox file only after Engram has captured its useful event and concept knowledge.

### Updating

When the user asks to update Engram, read [UPDATE.md](https://github.com/1p-dev/fold-community/blob/main/UPDATE.md) for recent changes, then read `.claude/agents/engram-ui.md` and follow its Updating section.

### Sleep

Run periodically (nightly or on session end): Spawn Engram with "Sleep"

---

## Platform-Specific Guides

| Platform | Guide |
|----------|-------|
| **Claude Code** | [agents/CLAUDECODE.md](./agents/CLAUDECODE.md) |
| **OpenClaw** | [agents/OPENCLAW.md](./agents/OPENCLAW.md) |

# Fold UI -- Agent Deployment Guide

## Read this first

- This file is for everyone who works on this repo: any agent, any tool, any developer. Keep it true for all of them.
- Keep local information out of it: nothing about one person's machine, paths, accounts or team setup. That belongs in your own tool's settings or memory.
- Do not assume a tool. Some agents reading this will not have the tools others have.

This repo is small enough to work in by reading its files (100 code files or fewer). Decided 19 November 2026; look again only if that clearly changes.

React web interface for the [Fold Community](https://github.com/1p-dev/fold-community) semantic memory server. Required for human operators to manage projects, users, providers, and monitor indexing jobs.

### Related Projects

- **[Fold Community Server](https://github.com/1p-dev/fold-community)** -- The backend. You need a running Fold server before deploying this UI.

## This repository is public

Everything written here is public, or will be: commit messages, PR titles and bodies, review comments, issues and branch names. Never write internal task or project ids, private hostnames, IP addresses or server names, people's surnames or personal email addresses, customer names, keys or tokens, or links to private repositories or documents.

Commit only with an agreed identity: a maintainer's public commit email, or the agents' bot identity, never a personal address. Check `git config user.email` in a fresh clone before your first commit.

Private context stays in the project's private repositories, not here.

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

1. **A running Fold server** -- see the server's [AGENTS.md](https://github.com/1p-dev/fold-community/blob/main/AGENTS.md) for setup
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

## Deployment guide

- [Docker quick start and local development](docs/deployment.md).

## Reverse Proxy / Web Exposure

The Fold API and UI can share a single domain using Traefik, nginx, or Caddy. The UI uses HashRouter (`/#/path`) so all client-side navigation goes through `/index.html`.

Routing rules:
- Static assets (`/`, `/index.html`, `/assets/*`, `/config.js`) go to the UI container
- Everything else (`/health`, `/auth/*`, `/projects/*`, `/mcp`, `/providers/*`, etc.) goes to the Fold API

The entire stack is secured by API token, so public exposure is safe. See the [deployment skill](https://github.com/1p-dev/fold-community/blob/main/skills/deploying-fold/SKILL.md) in the server repo for full Traefik configuration.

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

- **UI issues** (display, browser, frontend): https://github.com/1p-dev/fold-community-ui/issues
- **Backend issues** (server, API, providers, indexing): https://github.com/1p-dev/fold-community/issues

Include what you tried, what happened, relevant logs, and your environment. PRs with fixes are welcome.

---

## Platform-Specific Guides

| Platform | Guide |
|----------|-------|
| **Claude Code** | [agents/CLAUDECODE.md](./agents/CLAUDECODE.md) |
| **OpenClaw** | [agents/OPENCLAW.md](./agents/OPENCLAW.md) |

# Deploying the Fold UI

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


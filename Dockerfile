# Build stage. Runs on the native build platform: the JS bundle is
# platform-independent, so emulating this stage per target arch (QEMU)
# only burns 10-20 minutes when the layer cache misses.
FROM --platform=$BUILDPLATFORM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build without baking in an API URL — it's injected at runtime via config.js
RUN npm run build

# Production stage - serve with nginx
FROM nginx:alpine

LABEL org.opencontainers.image.source="https://github.com/1p-dev/fold-community-ui" \
  org.opencontainers.image.url="https://1p.dev" \
  org.opencontainers.image.licenses="Apache-2.0" \
  org.opencontainers.image.title="Fold Community UI" \
  org.opencontainers.image.description="Web interface for the Fold Community semantic memory server"

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets from builder
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy entrypoint script
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh

# Expose port
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]

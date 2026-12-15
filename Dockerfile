FROM node:22-bookworm-slim

# Install ffmpeg (required by whatsapp-bot mediaHelper) and build tools for npm packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    git \
    ca-certificates \
    python3 \
    make \
    g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install WhatsApp bot dependencies first
COPY whatsapp-bot/package*.json ./whatsapp-bot/
RUN cd /app/whatsapp-bot && npm install

# Install Next.js web dependencies
COPY web/package*.json ./web/
RUN cd /app/web && npm install

# Copy application source
COPY whatsapp-bot/ ./whatsapp-bot/
COPY web/ ./web/
COPY start.sh ./start.sh

# Build Next.js production bundle
RUN cd /app/web && npm run build

RUN sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh

ENV NODE_ENV=production \
    WEB_PORT=3000 \
    BOT_PORT=3001

# Separate ports: 3000 for Next.js web, 3001 for WhatsApp bot
EXPOSE 3000 3001

CMD ["/app/start.sh"]

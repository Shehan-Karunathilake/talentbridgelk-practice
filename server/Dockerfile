FROM node:24-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production

# Install production dependencies.
COPY package.json package-lock.json ./

RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# Copy only required application source files.
COPY --chown=node:node server.js ./
COPY --chown=node:node config ./config
COPY --chown=node:node data ./data
COPY --chown=node:node middleware ./middleware
COPY --chown=node:node models ./models
COPY --chown=node:node routes ./routes
COPY --chown=node:node utils ./utils

# Run the application as a non-root user.
USER node

EXPOSE 5000

CMD ["node", "server.js"]
FROM node:24.23.0-bookworm-slim AS build
ENV PNPM_HOME=/pnpm
ENV PATH=/pnpm:$PATH
WORKDIR /repo
RUN npm install --global --no-audit --no-fund pnpm@10.34.9
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
RUN pnpm fetch
COPY apps/mobile/package.json apps/mobile/
COPY apps/api/ apps/api/
COPY packages/api-client/ packages/api-client/
COPY packages/tooling/ packages/tooling/
RUN pnpm --filter @ochuko/api... install --frozen-lockfile --offline \
    && pnpm --filter @ochuko/api build \
    && pnpm --filter @ochuko/api deploy --legacy --prod /runtime

FROM node:24.23.0-alpine
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx /opt/yarn* /usr/local/bin/yarn*
ENV NODE_ENV=production PORT=3000
WORKDIR /repo/apps/api
COPY --from=build --chown=node:node /runtime/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/api/dist ./dist
COPY --from=build --chown=node:node /repo/apps/api/scripts ./scripts
COPY --chown=node:node infrastructure/database/migrations /repo/infrastructure/database/migrations
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

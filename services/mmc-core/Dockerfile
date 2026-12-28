FROM node:26.15.1-bookworm-slim AS build
WORKDIR /workspace
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY services/mmc-core/package.json services/mmc-core/package.json
COPY packages/mmc-api-contract/package.json packages/mmc-api-contract/package.json
COPY apps/mmc-web/package.json apps/mmc-web/package.json
RUN pnpm install --frozen-lockfile --prod=false --filter @mmc/mmc-core...
COPY services/mmc-core services/mmc-core
RUN pnpm --filter @mmc/mmc-core exec tsc -p tsconfig.build.json
RUN pnpm deploy --legacy --filter @mmc/mmc-core --prod /out

FROM node:26.15.1-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PRIVATE_STORAGE_ROOT=/var/lib/mmc/private-storage
RUN groupadd --system mmc && useradd --system --gid mmc mmc
RUN mkdir -p /var/lib/mmc/private-storage && chown -R mmc:mmc /var/lib/mmc
COPY --from=build /out ./
COPY --from=build /workspace/services/mmc-core/dist ./dist
COPY --from=build /workspace/services/mmc-core/migrations ./migrations
USER mmc
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "require('http').get('http://127.0.0.1:3000/health/live', response => process.exit(response.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"
CMD ["node", "dist/main.js"]

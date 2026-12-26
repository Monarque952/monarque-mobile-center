FROM node:26.15.1-bookworm-slim AS build
WORKDIR /workspace
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY services/mmc-core/package.json services/mmc-core/package.json
RUN pnpm install --frozen-lockfile
COPY services/mmc-core services/mmc-core
RUN pnpm --filter @mmc/mmc-core build
RUN pnpm deploy --legacy --filter @mmc/mmc-core --prod /out

FROM node:26.15.1-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN groupadd --system mmc && useradd --system --gid mmc mmc
COPY --from=build /out ./
COPY --from=build /workspace/services/mmc-core/dist ./dist
COPY --from=build /workspace/services/mmc-core/migrations ./migrations
USER mmc
EXPOSE 3000
CMD ["node", "dist/main.js"]

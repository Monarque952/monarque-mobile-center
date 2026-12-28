FROM node:26.15.1-bookworm-slim AS build
WORKDIR /workspace
RUN npm install --global pnpm@11.25.0
ARG NEXT_PUBLIC_API_BASE_URL
ARG NEXT_PUBLIC_USE_MOCKS=false
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV NEXT_PUBLIC_USE_MOCKS=$NEXT_PUBLIC_USE_MOCKS
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY apps/mmc-web/package.json apps/mmc-web/package.json
COPY packages/mmc-api-contract/package.json packages/mmc-api-contract/package.json
RUN pnpm install --frozen-lockfile --prod=false --filter @mmc/mmc-web...
COPY apps/mmc-web apps/mmc-web
COPY packages/mmc-api-contract packages/mmc-api-contract
RUN pnpm --filter @mmc/mmc-web build
RUN pnpm deploy --legacy --filter @mmc/mmc-web --prod /out

FROM node:26.15.1-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
RUN groupadd --system mmc && useradd --system --gid mmc mmc
COPY --from=build --chown=mmc:mmc /out ./
COPY --from=build --chown=mmc:mmc /workspace/apps/mmc-web/.next ./.next
USER mmc
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD node -e "require('http').get('http://127.0.0.1:3000/', response => process.exit(response.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"
CMD ["node", "node_modules/next/dist/bin/next", "start"]

FROM node:24-slim AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME/bin:$PATH"
RUN corepack enable

FROM base AS prod

WORKDIR /app                          
COPY pnpm-lock.yaml .                 
RUN pnpm fetch --prod

COPY . .
RUN pnpm install --frozen-lockfile --dangerously-allow-all-builds
RUN pnpm run build

FROM base
WORKDIR /app
COPY --from=prod /app/node_modules ./node_modules
COPY --from=prod /app/dist ./dist
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT [ "/app/docker-entrypoint.sh" ]
CMD [ "node", "dist/main.js" ]
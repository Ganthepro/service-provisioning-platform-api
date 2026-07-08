# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Uses **pnpm** and the NestJS CLI.

```bash
pnpm install
pnpm start:dev        # watch mode (nest start --watch)
pnpm start:prod       # node dist/main (after pnpm build)
pnpm build            # nest build -> dist/
pnpm lint             # eslint --fix over {src,apps,libs,test}
pnpm format           # prettier --write

pnpm test                              # all unit specs (*.spec.ts under src/)
pnpm test -- users.service.spec.ts     # a single spec file
pnpm test -- -t "creates a user"       # single test by name
pnpm test:e2e                          # e2e specs in test/ (jest-e2e.json)
pnpm test:cov                          # coverage
```

Jest is configured inline in `package.json`: `rootDir` is `src/`, test regex is `.*\.spec\.ts$`, transformed with `ts-jest`.

## Architecture

NestJS 11 REST API (`coop-nestjs`) for a service-provisioning platform. MongoDB via `@nestjs/mongoose`, config validated with Joi, and OpenTelemetry/Prometheus wired in at the root module.

### Configuration
- Env vars are validated by the Joi schema in [src/shared/config/dotenv.config.ts](src/shared/config/dotenv.config.ts) at boot; `ConfigModule` aborts on the first validation error. Loaded from `.env`.
- **Never read env vars by raw string.** Every key has a constant in [src/shared/constants/global-config.constant.ts](src/shared/constants/global-config.constant.ts); access via `configService.get(GLOBAL_CONFIG.X)`. When adding a config value, update the Joi schema, the `GLOBAL_CONFIG` map, and the consumer together.
- In production, secrets are injected by Vault: [docker-entrypoint.sh](docker-entrypoint.sh) sources `/vault/secrets/config` before starting the app.

### Observability
[src/app.module.ts](src/app.module.ts) configures `@metinseylan/nestjs-opentelemetry`: OTLP HTTP trace export, a Prometheus metrics endpoint (`PROMETHEUS_PORT`, default 9000), composite W3C + B3 propagators, and a hook that marks spans as errors on HTTP status >= 400. This is boilerplate-heavy; leave it unless changing telemetry behavior.

### Feature module pattern
Each domain is a self-contained module under `src/<domain>/` (see `src/users/` as the reference). Standard layout: `<domain>.module.ts`, `.controller.ts`, `.service.ts`, `.schema.ts`, and `dtos/` (with a barrel `index.ts`).

- **Schemas** use `@Schema({ timestamps: true, versionKey: false })` with `@Prop` fields. Register the model via `MongooseModule.forFeatureAsync` using a `*SchemaFactory` function (which attaches plugins like `mongoose-autopopulate`) — see [src/users/users.schema.ts](src/users/users.schema.ts) and [src/users/users.module.ts](src/users/users.module.ts).
- **Services** translate Mongoose errors into Nest HTTP exceptions: catch `Error.ValidationError` -> `BadRequestException`, `Error.DocumentNotFoundError` -> `NotFoundException` (queries use `.orFail()`), and fall through to `InternalServerErrorException`. See [src/users/users.service.ts](src/users/users.service.ts).
- **Controllers** are thin: call the service, wrap the result in a response DTO via `new XResponseDto(...)`, and document responses with `@ApiResponse` (Swagger). Errors are documented with the shared `ErrorResponseDto`.

### DTO conventions
- Request DTOs are validated with `class-validator` decorators and documented with `@ApiProperty` / `@ApiPropertyOptional` (description + example on every field).
- Response DTOs map from documents in their **constructor** (not class-transformer). Query DTOs extend `PaginationQueryDto`.
- Enums live in [src/shared/enum/](src/shared/enum/) and are referenced by both the schema (`enum: Role`) and DTO validation (`@IsEnum(Role)`).

### Pagination
List endpoints use the chainable `PaginationFeatures<T>` builder in [src/shared/pagination/pagination-features.ts](src/shared/pagination/pagination-features.ts): wrap a Mongoose query + a `PaginationQueryDto`, then chain `.filter().pagination().sorting()` (optionally `.populate()`), and read `.mongooseQuery` (results) and `.total` (count). Return a paginated response by extending the `PaginatedResponse(ItemDto)` mixin from [src/shared/pagination/dtos/](src/shared/pagination/dtos/) — see `PaginatedUserResponseDto`. `.filter()` strips `page`/`sort`/`limit` and treats remaining query fields as Mongo filters; default sort is `-createdAt`.

## Notes
- The `feat/users-auth` branch is mid-development: `UsersModule` and the MongoDB connection (`MongooseModule.forRoot`) are **not yet imported into `AppModule`**, and auth (password handling on `CreateUserDto`, the commented-out `AuthenticatedRequest` in the controller) is not implemented. Wire these up when extending the feature.
- `noImplicitAny` is off and several `@typescript-eslint` unsafe rules are downgraded to warnings ([eslint.config.mjs](eslint.config.mjs)); `no-floating-promises` is a warning, so still `await`/`void` promises deliberately.

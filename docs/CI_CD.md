# CI/CD Pipeline Configuration

## Overview
The CI/CD pipeline ensures that every change to the KoraSystems monorepo is validated through a series of independent jobs. The pipeline runs on every push to `main` and `develop` branches, and on pull requests targeting these branches.

## Pipeline Jobs

### 1. Lint
- **Runs on**: `ubuntu-latest`
- **Purpose**: Code quality checks using ESLint
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm lint`
- **Dependencies**: None (independent job)

### 2. Typecheck
- **Runs on**: `ubuntu-latest`
- **Purpose**: TypeScript type validation
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm typecheck`
  - Note: Depends on `build` completing first (outputs are verified)
- **Dependencies**: None (independent job, but output depends on build)

### 3. Build
- **Runs on**: `ubuntu-latest`
- **Purpose**: Production build verification
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm build`
  - Note: `dependsOn: [lint, typecheck]` ensures lint and typecheck pass first
- **Dependencies**: lint, typecheck

### 4. check-deps
- **Runs on**: `ubuntu-latest`
- **Purpose**: Dependency verification and security scanning
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm run check:deps` — verifies all workspace packages are present and resolves
  - Run dependency security checks (verifies no vulnerable dependencies)
- **Dependencies**: None (independent job)

### 5. Prisma Schema Validation
- **Runs on**: `ubuntu-latest`
- **Purpose**: Validate Prisma schema and generate client
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm db:generate` — generates the Prisma client from the schema
  - Run `pnpm db:push --preview-feature` — validates schema against database (use with caution)
- **Dependencies**: None (independent job)

### 6. Migration Validation
- **Runs on**: `ubuntu-latest`
- **Purpose**: Validate migration consistency
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm --filter @kora/database migrate:status` — checks migration status
  - Run `pnpm --filter @kora.database migrate diff --from-name="" --to-name="" --script` — generates migration script diff
- **Dependencies**: None (independent job)

### 7. Unit Tests
- **Runs on**: `ubuntu-latest`
- **Purpose**: Run unit test suite
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm test` — runs vitest unit tests
  - Note: Uses isolated test database configuration
- **Dependencies**: None (independent job)

### 8. Integration Tests
- **Runs on**: `ubuntu-latest`
- **Purpose**: Run integration tests with PostgreSQL container
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Start PostgreSQL service container (`postgres:15`)
  - Run integration test suite against the running PostgreSQL
  - Tests cover: authentication, tenant isolation, sales workflows, ledger postings, M-Pesa callbacks, supplier/customer workflows
- **Dependencies**: PostgreSQL service container
- **Important**: The job will fail if the PostgreSQL container is not available or integration tests fail.

### 9. Production Build
- **Runs on**: `ubuntu-latest`
- **Purpose**: Verify production build succeeds
- **Steps**:
  - Checkout code
  - Install pnpm v9.15.9
  - Install dependencies with `pnpm install --frozen-lockfile`
  - Run `pnpm build`
- **Dependencies**: lint, typecheck (via needs: [lint, typecheck])

### 10. Branch Protection Recommendations
- **Main branch**: Require status checks from all above jobs. Require linear history. Require code owner reviews. Require 1 approval.
- **Develop branch**: Require status checks from lint, typecheck, and build. Require 1 approval.
- **Pull requests**: Require status checks from lint, typecheck, and build. Require 1 approval from a team member.
- **Status check requirements**: All checks must pass before merge. Checks must include: lint, typecheck, build, check-deps, prisma validation, and integration tests.

## Dependency Management

### Frozen Lockfile
- `pnpm install --frozen-lockfile` is used in all jobs to ensure consistent dependency versions
- The lockfile is the source of truth for dependency versions
- CI will fail if `pnpm-lock.yaml` is out of sync with `package.json` files

### pnpm Caching
- pnpm cache is configured at the home directory level (`~/.pnpm_store`)
- Cache is restored between job runs for speed
- Cache is invalidated when lockfile changes

## Environment Setup

### Node.js Version
- All jobs use Node.js 20 (as specified in `package.json` engines field)
- Configured via `actions/setup-node` with version `20`

### PostgreSQL for Integration Tests
- Integration tests use a PostgreSQL 15 service container
- Connection string uses `DATABASE_URL` from environment variables
- The database is torn down after the job completes
- Connection pooling is managed by Prisma

## Workflow Triggers
- **Push**: `main`, `develop` branches
- **Pull Request**: `main`, `develop` branches
- **Manual**: Can be triggered via `workflow_dispatch`

## Job Independence
Every job is independently reproducible:
- Each job installs its own dependencies with `pnpm install --frozen-lockfile`
- No job relies on artifacts from another job (except build depends on lint and typecheck)
- Each job can be run in isolation
- Failures in one job do not prevent other jobs from running (except where `needs` specifies dependencies)
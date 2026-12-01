# Backup and Restore

## Database Backup Strategy

### Automated Backups
- **PostgreSQL**: Use `pg_dump` for logical backups of the `kora` schema
- **Frequency**: Daily automatic backups for production environments
- **Retention**: 7 days of incremental backups, 30 days of full backups
- **Stored**: In secure cloud storage with encryption at rest

### Backup Command
```bash
# Full backup of kora schema
pg_dump -h HOST -U kora_app -d neondb --schema=kora --no-owner --no-acl \
  | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz

# With TLS (required for Neon)
PGSSLMODE=require pg_dump --host=ep-XXXX.region.aws.neon.tech --dbname=neondb --schema=kora \
  | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz
```

### Point-in-Time Recovery (PITR)
- Enable PostgreSQL WAL (Write-Ahead Logging)
- Configure backup command for continuous archiving
- Restore to any point within backup retention window
- Test PITR restoration in staging periodically

## Restore Procedure

### Pre-Restore Validation
1. Verify backup integrity: `pg_restore --list backup.sql.gz`
2. Confirm backup is from expected time window
3. Identify target transaction ID to roll back to (if point-in-time)
4. Notify stakeholders of impending data restoration
5. Ensure production is in maintenance mode if performing destructive restore

### Full Database Restore
```bash
# Restore from compressed backup
gunzip -c backup_YYYYMMDD_HHMMSS.sql.gz | psql -h HOST -U kora_app -d neondb --schema=kora

# Or using pg_restore for individual table recovery
pg_restore -d neondb --schema=kora --jobs=4 backup_YYYYMMDD_HHMMSS.sql.gz
```

### Selective Table Restore
```bash
# Restore specific tables
pg_restore -d neondb --schema=kora --tables=Product --tables=Sale --tables=Transaction \
  backup_YYYYMMDD_HHMMSS.sql.gz
```

## Disaster Recovery

### Data Loss Scenarios
1. **Accidental data deletion**: Restore from latest backup, or use PITR to target time
2. **Corrupt database pages**: Use PostgreSQL page-level recovery
3. **Accidental `DROP TABLE`**: Restore from backup (if not using `ON DELETE` cascade that removed dependent data)
4. **Region failure**: Restore to secondary region using cloud provider backup features

### Rollback vs Restore
- **Rollback**: Use Prisma migration rollback (`pnpm db:migrate rollback`) for recent schema/data changes
- **Restore**: Use database backup restore for catastrophic data loss
- **Never** use `pnpm db:reset` in production — destroys all data

## Production Database Safeguards

### Never Run These in Production
- `pnpm --filter @kora/database reset` — destroys ALL data
- `DROP TABLE` or `DELETE FROM` without WHERE clause
- `TRUNCATE` on tables with foreign key dependencies
- `pnpm db:push` without migration preview — can overwrite custom data

### Safe Migration Operations
- `pnpm --filter @kora/database migrate deploy` — controlled deployment
- `pnpm --filter @kora/database migrate resolve --rolled-back <name>` — mark migration as rolled back
- `pnpm --filter @kora/database migrate status` — check migration status
- `prisma migrate make <name>` — create new migration (always)
- `prisma migrate reset` — ONLY in development, never production

### Backup Verification
- Test restore procedure in staging before needing it in production
- Verify backup contains expected table structure and data counts
- Confirm backup can be restored to a fresh database
- Store backups in separate region/zone from production database
- Encrypt backup files at rest

## Snapshot Strategy

### Prisma Migration Snapshots
- Each deployed migration is a snapshot of the schema at that point
- `prisma migrate save` — save migration without applying (advanced use)
- Keep migration history in version control (`packages/database/prisma/migrations/`)
- Never delete migration files — they're the record of schema evolution

### Data Snapshots
- Take database snapshot before major operations (major schema changes, large data migrations)
- Label snapshots with: date, operation purpose, expected outcome
- Keep snapshot for minimum 30 days for major business changes
- Document snapshot purpose and restore procedure

## Compliance and Auditing

### Data Protection Act (Kenya) compliance
- Data minimisation: only back up data that is necessary
- Purpose limitation: backups used only for recovery, not for other purposes
- Secure deletion: securely dispose of old backups beyond retention period
- Accountability: log all backup and restore operations

### Audit Log Requirements
- Record: who initiated backup, when, what was backed up, where it's stored
- Record: who initiated restore, when, what was restored, from where
- Keep logs for minimum 12 months
- Store logs separately from backup data
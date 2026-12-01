# Rollback Procedures

## Prisma Migration Rollback

### Controlled Migration Rollback
```bash
# Rollback last migration
pnpm --filter @kora/database migrate rollback

# Rollback specific number of migrations
pnpm --filter @kora/database migrate rollback --count 3

# Rollback to specific migration name
pnpm --filter @kora/database migrate rollback --target < migration-name >
```

### What Migration Rollback Does
- Reverts the most recent migration's changes to the database schema
- Rolls back SQL statements in reverse order
- Does NOT delete data that was added by the migration (depends on the migration's down() function)
- Prisma generates `down()` functions for irreversible changes where possible

### When NOT to Use Migration Rollback
- **Never use `pnpm db:reset` in production** — destroys ALL data
- If migration made irreversible changes (e.g., dropped columns, deleted data)
- If migration data was modified, not just added
- If you need to revert to a specific point in time (use backup restore instead)
- If more than one migration needs rolling back simultaneously (complex scenario)

### Irreversible Migration Handling
If a migration has no `down()` function or the `down()` is complex:

1. **Manual reversal**: Write custom SQL to reverse the changes
2. **Create new migration**: Create a new migration that reverses the previous one
3. **Backup first**: Always backup before running rollback
   ```bash
   # Backup before rollback
   pg_dump --schema=kora > pre_rollback_$(date +%Y%m%d).sql
   ```

## Application Rollback

### Feature Flag Rollback
- Use environment variables to toggle features on/off
- `DISBURSEMENT_PROVIDER=simulated` — disables live disbursement
- `KORA_ALLOW_DEMO_LOGIN=false` — disables demo login
- `KORA_SEED_DEMO=false` — disables demo seed data

### Configuration Rollback
- Restore `.env` from last known good configuration
- Use Render/Vercel dashboard to rollback environment variables
- Redeploy with previous deployment if current deployment is broken

### Database Data Rollback
If accidental data modification occurs:

1. **Identify the change**: Determine what data was modified, when, and by which operation
2. **Check for audit trail**: Look for ledger entries or audit logs that record the change
3. **Restore from backup**: If the change is significant, restore from the latest backup
4. **Manual correction**: If the change is minor and identifiable, correct the specific records

## Migration Safety Checklist

### Before Running Any Migration
- [ ] Run `pnpm db:generate` to validate schema changes
- [ ] Run `pnpm db:migrate status` to check current migration state
- [ ] Create backup of production database
- [ ] Test migration in staging environment first
- [ ] Verify `down()` function exists and is tested (if using rollback)
- [ ] Inform stakeholders of planned migration
- [ ] Schedule migration during low-traffic window
- [ ] Have rollback plan ready (documented in ROLLBACK.md)

### After Running Migration
- [ ] Verify schema changed as expected: `pnpm db:generate`
- [ ] Run integration tests against updated schema
- [ ] Check migration status: `pnpm --filter @kora/database migrate status`
- [ ] Monitor application logs for errors
- [ ] Verify business critical workflows still function
- [ ] Document the migration in CHANGELOG.md

## Emergency Rollback Procedure

### Situation: Production database data accidentally modified/deleted

1. **Stop** any ongoing operations that might worsen the situation
2. **Assess** the extent of data loss/modification
3. **Backup** the current database state (before attempting any restore)
   ```bash
   pg_dump --schema=kora > emergency_backup_$(date +%Y%m%d_%H%M%S).sql
   ```
4. **Determine** restore source:
   - Latest backup (if within retention window)
   - Point-in-time recovery (if WAL archiving enabled)
   - Staging database copy (if recent sync exists)
5. **Execute restore** using appropriate method
6. **Verify** data integrity after restore
7. **Investigate** root cause and prevent recurrence
8. **Document** the incident and resolution

### Contact escalation
- Notify platform team lead
- Notify database administrator
- If financial data affected: notify compliance/Security team
- If personal data affected: notify data protection officer (Korea Data Protection Act)

## Rollback Testing

### Test Rollback Procedure
- Test rollback in staging environment before needing it in production
- Test rolling back one migration, then two migrations
- Test that data is preserved or rolled back as expected
- Test that application functions correctly after rollback
- Document test results and any issues found

### Rollback Test Checklist
- [ ] Can roll back one migration successfully
- [ ] Can roll back two migrations successfully
- [ ] Data state is as expected after rollback
- [ ] Application starts and functions after rollback
- [ ] No orphaned records or inconsistent state
- [ ] Test is repeatable (can run again with same results)
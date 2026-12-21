# Upgrading a database from an earlier release

From 0.1.19, `make db-migrate` and the ECS migrate task bring a database installed from any earlier release to the new release's schema on their own. Nothing on this page needs running by hand for the schema, whichever release the database came from and whether or not the steps below were ever run. Run `make db-migrate` (locally) or the migrate task (deployed), then the seed, as for any release.

Releases up to 0.1.18 shipped the database schema as one baseline migration, `app/prisma/migrations/0_init`, rebuilt from the schema at each release. `prisma migrate deploy` skips a migration it has already recorded, so a database installed from one of those releases kept that release's schema through every later one:

| Installed from | What an upgrade to 0.1.18 left behind |
|---|---|
| 0.1.14 | No `FipsImpactLevel` or `Fips200Requirement` table, so the seed fails on `20-fips.sql`; `NistControl.priority` still in place; and everything in the next row |
| 0.1.16 or 0.1.17 | The `ExternalEntity` and `NistControlExternalEntity` tables, the `EntityType` enum and `NistControl.referencePolicy` still in place, unless the steps under "What 0.1.18 removes" were run |
| 0.1.18 | Nothing |

0.1.19 keeps 0.1.18's `0_init` unchanged from then on and ships each later schema change as a migration of its own, which `prisma migrate deploy` applies like any other. Its first, `20261217000000_align_earlier_release_databases`, makes up whatever a database in that table is missing, checking before each step, and records 0.1.18's checksum for `0_init`. On a database already at 0.1.18's schema it changes nothing.

### If that migration fails

It runs as a single statement, so a failure changes nothing. The likely cause is something added to the database by hand that depends on what it drops, such as a view over `ExternalEntity` or a foreign key to it. Prisma then records the migration as failed and refuses every later `migrate deploy` (error P3009) until it is resolved:

1. Read the error `make db-migrate` printed, and remove or change the object it names.
2. Mark the failed attempt as rolled back, from `app/`, with `DATABASE_URL` naming the database:

   ```bash
   yarn prisma migrate resolve --rolled-back 20261217000000_align_earlier_release_databases
   ```

3. Run `make db-migrate` again. The migration checks before each step, so running it again is safe.

### On a Windows clone made before 0.1.19

From 0.1.19, migrations check out with LF line endings on every system. A Windows clone made earlier with `core.autocrlf` keeps its CRLF copies after `git pull`, because git rewrites only files that changed, and 0.1.18's `0_init` did not. The migration above records the LF file's checksum, so the clone's copy no longer matches what the database records. Prisma 7 treats the two as the same file; a later Prisma may not. After pulling, write the migrations out again, from the repository's root:

```bash
git rm -r -q --cached app/prisma/migrations
git checkout HEAD -- app/prisma/migrations
```

This replaces every tracked file under `app/prisma/migrations`, so commit or set aside any change to one first. Untracked files there are left alone.

The rest of this page is what 0.1.18 asked for by hand. Only the local database's name still applies.

## 0.1.17 to 0.1.18

### The local database's name

0.1.18 names the local database `zt_decoder_ring_nist`; 0.1.17 named it `zt_decoder_ring_standard`. With an `app/.env` from 0.1.17, `make db-migrate` and `make db-seed` stop, because its `DATABASE_URL` names a database other than this checkout's. Pointing `DATABASE_URL` at the new name instead gives an empty database and leaves the old one unused. Either:

- rename the database, with nothing connected to it, then change the database name at the end of `DATABASE_URL` in `app/.env`:

  ```bash
  docker exec zt-decoder-ring-db psql -U ztdecoder -d postgres \
    -c 'ALTER DATABASE zt_decoder_ring_standard RENAME TO zt_decoder_ring_nist;'
  ```

- or keep the old name, by setting `DEV_DB_NAME=zt_decoder_ring_standard` in the environment of every `make` command.

A deployed database is named by its stack, so this applies to the local one only.

### What 0.1.18 removes

From 0.1.19, `make db-migrate` does this, so skip this section on a database you are moving to 0.1.19 or later. It stays for a database that runs 0.1.18.

0.1.18 drops the `ExternalEntity` and `NistControlExternalEntity` tables, the `EntityType` enum and the `NistControl.referencePolicy` column. Nothing reads them, and the seed never wrote them: the two tables are empty and the column is NULL on every row. On a database created from 0.1.17, `make db-migrate` reports "No pending migrations to apply" and leaves them in place. The app and `make db-seed` run either way, but the schema then differs from a fresh 0.1.18 database.

Once 0.1.18 is running, not before (0.1.17's seed still clears those tables), run this once on each such database:

```sql
ALTER TABLE "ExternalEntity" DROP CONSTRAINT "ExternalEntity_createdById_fkey";
ALTER TABLE "ExternalEntity" DROP CONSTRAINT "ExternalEntity_updatedById_fkey";
ALTER TABLE "NistControlExternalEntity" DROP CONSTRAINT "NistControlExternalEntity_createdById_fkey";
ALTER TABLE "NistControlExternalEntity" DROP CONSTRAINT "NistControlExternalEntity_externalEntityId_fkey";
ALTER TABLE "NistControlExternalEntity" DROP CONSTRAINT "NistControlExternalEntity_nistControlId_fkey";
DROP TABLE "ExternalEntity";
DROP TABLE "NistControlExternalEntity";
DROP TYPE "EntityType";
ALTER TABLE "NistControl" DROP COLUMN "referencePolicy";
```

Locally, with the SQL saved as `upgrade-0.1.18.sql`, as one transaction that stops on the first error (the commands on this page name `zt_decoder_ring_nist`; use `zt_decoder_ring_standard` if you kept the old name):

```bash
docker exec -i zt-decoder-ring-db psql -U ztdecoder -d zt_decoder_ring_nist \
  -v ON_ERROR_STOP=1 --single-transaction < upgrade-0.1.18.sql
```

On a deployed database, run the same file the same way through whatever access your deployment has to it.

### The baseline's recorded checksum

From 0.1.19, `make db-migrate` records this too.

The database still records 0.1.17's checksum for `0_init`. `make db-migrate` and `prisma migrate status` don't mind, but `prisma migrate dev` reports that `0_init` was modified after it was applied. To record 0.1.18's, which is the SHA-256 of the migration file:

```bash
sum=$(shasum -a 256 app/prisma/migrations/0_init/migration.sql | cut -d' ' -f1)
docker exec zt-decoder-ring-db psql -U ztdecoder -d zt_decoder_ring_nist \
  -c "UPDATE \"_prisma_migrations\" SET checksum = '$sum' WHERE migration_name = '0_init';"
```

After both steps, the schema matches a fresh 0.1.18 database, and `prisma migrate diff` from the database to `schema.prisma` finds no difference.

# Upgrading a database from an earlier release

Each release ships its database schema as one baseline migration, `app/prisma/migrations/0_init`, rebuilt from the schema when the release is made. `prisma migrate deploy` (which `make db-migrate` and the ECS migrate task both run) applies it to an empty database, and skips it on a database that already records it, so it never changes the schema of a database created from an earlier release. When a release changes the schema, this page says what to run by hand on such a database. Run it on every database the app uses: your local one and each deployed one.

A release with no section here changes nothing that needs a hand.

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

The database still records 0.1.17's checksum for `0_init`. `make db-migrate` and `prisma migrate status` don't mind, but `prisma migrate dev` reports that `0_init` was modified after it was applied. To record 0.1.18's, which is the SHA-256 of the migration file:

```bash
sum=$(shasum -a 256 app/prisma/migrations/0_init/migration.sql | cut -d' ' -f1)
docker exec zt-decoder-ring-db psql -U ztdecoder -d zt_decoder_ring_nist \
  -c "UPDATE \"_prisma_migrations\" SET checksum = '$sum' WHERE migration_name = '0_init';"
```

After both steps, the schema matches a fresh 0.1.18 database, and `prisma migrate diff` from the database to `schema.prisma` finds no difference.

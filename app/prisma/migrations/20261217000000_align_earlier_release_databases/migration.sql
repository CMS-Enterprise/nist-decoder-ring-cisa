-- Bring a database installed from an earlier release to the schema the migrations before this
-- one build, wherever it stopped short, and do nothing on one that is already there.
--
-- Releases up to 0.1.18 shipped one baseline migration, 0_init, rebuilt from the schema each
-- time. prisma migrate deploy skips a migration it has already recorded, so a database
-- installed from one release kept that release's schema through every later one:
--   - installed from 0.1.14: no FipsImpactLevel or Fips200Requirement table, and
--     NistControl.priority still in place (both changed in 0.1.16);
--   - installed from 0.1.14, 0.1.16 or 0.1.17: ExternalEntity, NistControlExternalEntity,
--     the EntityType enum and NistControl.referencePolicy still in place (all retired in
--     0.1.18), unless the steps in docs/runbooks/upgrading.md were run by hand.
-- Only a database installed from a release records 0_init, so the block does nothing on any
-- other: one built by the migrations, or by psql with no _prisma_migrations table. That also
-- keeps the drops away from a line whose schema still has these columns, should this file
-- ever be copied there. On a release database, each step checks before it acts, so it is
-- safe on any of those releases, on one where the runbook's steps were run, and on a fresh
-- install, where it changes nothing. The definitions are the ones the original migrations
-- used.

DO $$
BEGIN
  -- Two statements, not one: the second cannot be planned where the table does not exist.
  IF to_regclass('"_prisma_migrations"') IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "_prisma_migrations" WHERE migration_name = '0_init') THEN
    RETURN;
  END IF;

  -- The FIPS 199 and FIPS 200 tables, if missing. Both are seeded by hand from the published
  -- standards, so the seed fills them once they exist.
  IF to_regclass('"FipsImpactLevel"') IS NULL THEN
    CREATE TABLE "FipsImpactLevel" (
        "id" TEXT NOT NULL,
        "rank" INTEGER NOT NULL,
        "effectPhrase" TEXT NOT NULL,
        "definitionText" TEXT NOT NULL,
        "amplificationText" TEXT NOT NULL,
        "sourceUrl" TEXT NOT NULL,
        "pdfPage" INTEGER NOT NULL,

        CONSTRAINT "FipsImpactLevel_pkey" PRIMARY KEY ("id")
    );
    CREATE UNIQUE INDEX "FipsImpactLevel_rank_key" ON "FipsImpactLevel"("rank");
  END IF;

  IF to_regclass('"Fips200Requirement"') IS NULL THEN
    CREATE TABLE "Fips200Requirement" (
        "controlFamilyId" TEXT NOT NULL,
        "sortOrder" INTEGER NOT NULL,
        "areaName" TEXT NOT NULL,
        "requirementText" TEXT NOT NULL,
        "sourceUrl" TEXT NOT NULL,
        "pdfPage" INTEGER NOT NULL,
        "deepLink" TEXT NOT NULL,

        CONSTRAINT "Fips200Requirement_pkey" PRIMARY KEY ("controlFamilyId")
    );
    CREATE UNIQUE INDEX "Fips200Requirement_sortOrder_key" ON "Fips200Requirement"("sortOrder");
    ALTER TABLE "Fips200Requirement" ADD CONSTRAINT "Fips200Requirement_controlFamilyId_fkey" FOREIGN KEY ("controlFamilyId") REFERENCES "ControlFamily"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  -- Columns that held NULL on every row: the stock catalog fills neither, and nothing reads them.
  ALTER TABLE "NistControl" DROP COLUMN IF EXISTS "priority";
  ALTER TABLE "NistControl" DROP COLUMN IF EXISTS "referencePolicy";

  -- The retired tables, never seeded and read by nothing, so empty. The link table goes first,
  -- since it refers to ExternalEntity; each table's own foreign keys go with it.
  DROP TABLE IF EXISTS "NistControlExternalEntity";
  DROP TABLE IF EXISTS "ExternalEntity";
  DROP TYPE IF EXISTS "EntityType";

  -- Record 0.1.18's baseline as the one applied. Each release's 0_init had its own checksum,
  -- the SHA-256 of its file, and the database keeps the one it was installed with. Prisma 7
  -- ignores the difference, and Prisma 8's release candidates don't read the checksum. Only
  -- the published checksums are replaced: 0.1.14's, the one 0.1.16 and 0.1.17 share, and the
  -- ones a checkout with CRLF line endings recorded for those files and for 0.1.18's. Any other
  -- value is left for someone to look at.
  UPDATE "_prisma_migrations"
     SET checksum = '4c2ec714b60f688338885307b3f5989200f846c8ab8447226bea17eacfabc406'
   WHERE migration_name = '0_init'
     AND checksum IN (
       '242ae860f55876278567db38eab50a4a22bc740efa8be9d6177f0c92dd7436a7', -- 0.1.14
       'de8744787bd427c4b566a31646dd540a568bf8a4d490530789acb9ec79c8ba2c', -- 0.1.14, CRLF
       '93e6b9053e3a169c8028f74cc4be4061c0093f26f5899035cdc9f6149b64dc78', -- 0.1.16 and 0.1.17
       '5970948a89df5b8fda73a3ec958e0046631e065ecf9ceb19c65b0cf0e5f97118', -- 0.1.16 and 0.1.17, CRLF
       '71902b4152e08290a86519c22ad4f3c2a2c8c2df23177a4d324a9cea081aac09'  -- 0.1.18, CRLF
     );
END $$;

-- Preserve approved resource bodies and book manifests without changing existing records.
CREATE OR REPLACE FUNCTION curriculum_resource_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD."status" IN ('APPROVED','PUBLISHED','SUPERSEDED') AND
   (NEW."body" IS DISTINCT FROM OLD."body" OR NEW."title" IS DISTINCT FROM OLD."title"
    OR NEW."type" IS DISTINCT FROM OLD."type" OR NEW."topicCode" IS DISTINCT FROM OLD."topicCode"
    OR NEW."versionId" IS DISTINCT FROM OLD."versionId" OR NEW."adoptionId" IS DISTINCT FROM OLD."adoptionId"
    OR NEW."schoolId" IS DISTINCT FROM OLD."schoolId" OR NEW."visibility" IS DISTINCT FROM OLD."visibility"
    OR NEW."language" IS DISTINCT FROM OLD."language" OR NEW."competencyCodes" IS DISTINCT FROM OLD."competencyCodes")
 THEN RAISE EXCEPTION 'Approved curriculum resources and book manifests are immutable'; END IF;
 IF OLD."status"='PUBLISHED' AND NEW."status" NOT IN ('PUBLISHED','SUPERSEDED')
 THEN RAISE EXCEPTION 'Published curriculum resources cannot return to draft'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER curriculum_resource_immutable BEFORE UPDATE ON "CurriculumResource"
 FOR EACH ROW EXECUTE FUNCTION curriculum_resource_immutable();

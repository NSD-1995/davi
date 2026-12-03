CREATE FUNCTION davi_guard_locked_mapping_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM "CurriculumLock" WHERE "adoptionId" = NEW."adoptionId") THEN
  RAISE EXCEPTION 'Locked curriculum mappings require a new revision';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "SchoolCurriculumMapping_locked_insert_guard" BEFORE INSERT ON "SchoolCurriculumMapping" FOR EACH ROW EXECUTE FUNCTION davi_guard_locked_mapping_insert();

CREATE FUNCTION davi_guard_instructional_plan() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status = 'APPROVED' AND (NEW.days IS DISTINCT FROM OLD.days OR NEW.configuration IS DISTINCT FROM OLD.configuration OR NEW."adoptionId" <> OLD."adoptionId" OR NEW."classId" <> OLD."classId" OR NEW."schoolId" <> OLD."schoolId" OR NEW.fingerprint <> OLD.fingerprint) THEN
  RAISE EXCEPTION 'Approved instructional plan is immutable';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "CurriculumInstructionalPlan_approved_guard" BEFORE UPDATE ON "CurriculumInstructionalPlan" FOR EACH ROW EXECUTE FUNCTION davi_guard_instructional_plan();

ALTER TABLE "CurriculumSectionProgress" ADD CONSTRAINT "CurriculumSectionProgress_positive" CHECK ("dayIndex" >= 0 AND "revision" > 0);
ALTER TABLE "CurriculumInstructionalPlan" ADD CONSTRAINT "CurriculumInstructionalPlan_lifecycle" CHECK (status IN ('DRAFT','APPROVED','ARCHIVED'));

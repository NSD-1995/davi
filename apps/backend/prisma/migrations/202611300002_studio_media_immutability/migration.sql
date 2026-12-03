CREATE FUNCTION curriculum_media_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM "CurriculumResource" WHERE "id"=OLD."resourceId" AND "status" IN ('APPROVED','PUBLISHED','SUPERSEDED'))
 THEN RAISE EXCEPTION 'Approved curriculum media is immutable; create a new resource version'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER curriculum_media_immutable BEFORE UPDATE OR DELETE ON "CurriculumMedia"
 FOR EACH ROW EXECUTE FUNCTION curriculum_media_immutable();

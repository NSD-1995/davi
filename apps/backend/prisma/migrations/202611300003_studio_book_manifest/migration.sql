CREATE TABLE "CurriculumBookResource" (
 "bookId" TEXT NOT NULL,
 "resourceId" TEXT NOT NULL,
 CONSTRAINT "CurriculumBookResource_pkey" PRIMARY KEY ("bookId","resourceId"),
 CONSTRAINT "CurriculumBookResource_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "CurriculumResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CurriculumBookResource_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "CurriculumResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "CurriculumBookResource_resourceId_idx" ON "CurriculumBookResource"("resourceId");
-- Preserve any editions assembled before this additive migration.
DO $$ DECLARE book RECORD; manifest JSONB; entry JSONB; BEGIN
 FOR book IN SELECT "id","body" FROM "CurriculumResource" WHERE LEFT("type",5)='BOOK_' LOOP
  BEGIN manifest:=book."body"::JSONB;
   IF jsonb_typeof(manifest->'resources')='array' THEN
    FOR entry IN SELECT jsonb_array_elements(manifest->'resources') LOOP
     INSERT INTO "CurriculumBookResource"("bookId","resourceId") SELECT book."id",r."id" FROM "CurriculumResource" r WHERE r."id"=entry->>'id' ON CONFLICT DO NOTHING;
    END LOOP;
   END IF;
  EXCEPTION WHEN invalid_text_representation THEN NULL; END;
 END LOOP;
END $$;
CREATE FUNCTION curriculum_book_manifest_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP IN ('UPDATE','DELETE') AND EXISTS (SELECT 1 FROM "CurriculumResource" WHERE "id"=OLD."bookId" AND "status" IN ('APPROVED','PUBLISHED','SUPERSEDED'))
 THEN RAISE EXCEPTION 'Approved book manifests are immutable'; END IF;
 IF TG_OP IN ('INSERT','UPDATE') AND EXISTS (SELECT 1 FROM "CurriculumResource" WHERE "id"=NEW."bookId" AND "status" IN ('APPROVED','PUBLISHED','SUPERSEDED'))
 THEN RAISE EXCEPTION 'Approved book manifests are immutable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER curriculum_book_manifest_immutable BEFORE INSERT OR UPDATE OR DELETE ON "CurriculumBookResource"
 FOR EACH ROW EXECUTE FUNCTION curriculum_book_manifest_immutable();

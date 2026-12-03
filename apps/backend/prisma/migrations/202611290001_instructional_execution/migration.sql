

-- CreateTable
CREATE TABLE "CurriculumLock" (
    "id" TEXT NOT NULL,
    "adoptionId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "lockedById" TEXT NOT NULL,
    "lockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CurriculumLock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurriculumInstructionalPlan" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "adoptionId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "fingerprint" TEXT NOT NULL,
    "configuration" JSONB NOT NULL,
    "days" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CurriculumInstructionalPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurriculumSectionProgress" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "dayIndex" INTEGER NOT NULL DEFAULT 0,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "tasks" JSONB NOT NULL DEFAULT '{}',
    "history" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "CurriculumSectionProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurriculumMedia" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "parameters" JSONB NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CurriculumMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumLock_adoptionId_key" ON "CurriculumLock"("adoptionId");

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumLock_adoptionId_schoolId_key" ON "CurriculumLock"("adoptionId", "schoolId");

-- CreateIndex
CREATE INDEX "CurriculumInstructionalPlan_schoolId_adoptionId_classId_idx" ON "CurriculumInstructionalPlan"("schoolId", "adoptionId", "classId");

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumInstructionalPlan_id_schoolId_key" ON "CurriculumInstructionalPlan"("id", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumSectionProgress_planId_sectionId_key" ON "CurriculumSectionProgress"("planId", "sectionId");

-- CreateIndex
CREATE UNIQUE INDEX "CurriculumMedia_storageKey_key" ON "CurriculumMedia"("storageKey");

-- CreateIndex
CREATE INDEX "CurriculumMedia_resourceId_idx" ON "CurriculumMedia"("resourceId");

-- AddForeignKey
ALTER TABLE "CurriculumLock" ADD CONSTRAINT "CurriculumLock_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumInstructionalPlan" ADD CONSTRAINT "CurriculumInstructionalPlan_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumSectionProgress" ADD CONSTRAINT "CurriculumSectionProgress_planId_schoolId_fkey" FOREIGN KEY ("planId", "schoolId") REFERENCES "CurriculumInstructionalPlan"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CurriculumMedia" ADD CONSTRAINT "CurriculumMedia_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "CurriculumResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Locked snapshots remain immutable even if an application path bypasses its edit guard.
CREATE FUNCTION davi_guard_locked_curriculum() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM "CurriculumLock" WHERE "adoptionId" = OLD.id)
 AND (NEW.content IS DISTINCT FROM OLD.content OR NEW."schoolId" IS DISTINCT FROM OLD."schoolId" OR NEW."academicYearId" IS DISTINCT FROM OLD."academicYearId" OR NEW."versionId" IS DISTINCT FROM OLD."versionId") THEN
  RAISE EXCEPTION 'Locked curriculum requires a new revision';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "SchoolCurriculum_locked_guard" BEFORE UPDATE ON "SchoolCurriculum" FOR EACH ROW EXECUTE FUNCTION davi_guard_locked_curriculum();

CREATE FUNCTION davi_guard_locked_mapping() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM "CurriculumLock" WHERE "adoptionId" = OLD."adoptionId") THEN
  RAISE EXCEPTION 'Locked curriculum mappings require a new revision';
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "SchoolCurriculumMapping_locked_guard" BEFORE UPDATE OR DELETE ON "SchoolCurriculumMapping" FOR EACH ROW EXECUTE FUNCTION davi_guard_locked_mapping();

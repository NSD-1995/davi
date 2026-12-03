-- AlterTable
ALTER TABLE "AcademicProgram" ADD COLUMN     "schoolCurriculumId" TEXT,
ALTER COLUMN "syllabusId" DROP NOT NULL;
-- AlterTable
ALTER TABLE "AiGeneration" ALTER COLUMN "schoolId" DROP NOT NULL;
-- CreateTable
CREATE TABLE "CurriculumTemplate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reviewerIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdById" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CurriculumTemplate_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "CurriculumVersion" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "content" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CurriculumVersion_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "CurriculumReview" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "actorId" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "qualification" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "qualifiedEducator" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CurriculumReview_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "SchoolCurriculum" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "versionId" TEXT,
    "parentId" TEXT,
    "name" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "content" JSONB NOT NULL,
    "conflicts" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolCurriculum_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "SchoolCurriculumMapping" (
    "id" TEXT NOT NULL,
    "adoptionId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "categoryCode" TEXT NOT NULL,
    "subjectCode" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,

    CONSTRAINT "SchoolCurriculumMapping_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "SchoolCurriculumOverride" (
    "id" TEXT NOT NULL,
    "adoptionId" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPLIED',
    "payload" JSONB NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolCurriculumOverride_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "CurriculumResource" (
    "id" TEXT NOT NULL,
    "visibility" TEXT NOT NULL,
    "schoolId" TEXT,
    "versionId" TEXT,
    "adoptionId" TEXT,
    "topicCode" TEXT NOT NULL,
    "competencyCodes" TEXT[],
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "cacheKey" TEXT,
    "generationId" TEXT,
    "createdById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CurriculumResource_pkey" PRIMARY KEY ("id")
);
-- CreateTable
CREATE TABLE "StudentLearningObservation" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "adoptionId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "competencyCode" TEXT NOT NULL,
    "observedOn" DATE NOT NULL,
    "progression" TEXT NOT NULL,
    "engagement" TEXT NOT NULL,
    "independence" TEXT NOT NULL,
    "comments" TEXT NOT NULL,
    "support" TEXT NOT NULL,
    "nextActivity" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentLearningObservation_pkey" PRIMARY KEY ("id")
);
-- CreateIndex
CREATE UNIQUE INDEX "CurriculumTemplate_code_key" ON "CurriculumTemplate"("code");
-- CreateIndex
CREATE INDEX "CurriculumVersion_status_idx" ON "CurriculumVersion"("status");
-- CreateIndex
CREATE UNIQUE INDEX "CurriculumVersion_templateId_label_key" ON "CurriculumVersion"("templateId", "label");
-- CreateIndex
CREATE INDEX "CurriculumReview_versionId_revision_idx" ON "CurriculumReview"("versionId", "revision");
-- CreateIndex
CREATE INDEX "SchoolCurriculum_schoolId_academicYearId_status_idx" ON "SchoolCurriculum"("schoolId", "academicYearId", "status");
-- CreateIndex
CREATE UNIQUE INDEX "SchoolCurriculum_id_schoolId_key" ON "SchoolCurriculum"("id", "schoolId");
-- CreateIndex
CREATE INDEX "SchoolCurriculumMapping_schoolId_classId_sectionId_idx" ON "SchoolCurriculumMapping"("schoolId", "classId", "sectionId");
-- CreateIndex
CREATE UNIQUE INDEX "SchoolCurriculumMapping_adoptionId_categoryCode_subjectCode_key" ON "SchoolCurriculumMapping"("adoptionId", "categoryCode", "subjectCode", "classId", "sectionId");
-- CreateIndex
CREATE INDEX "SchoolCurriculumOverride_schoolId_adoptionId_idx" ON "SchoolCurriculumOverride"("schoolId", "adoptionId");
-- CreateIndex
CREATE INDEX "CurriculumResource_visibility_status_versionId_idx" ON "CurriculumResource"("visibility", "status", "versionId");
-- CreateIndex
CREATE INDEX "CurriculumResource_schoolId_adoptionId_idx" ON "CurriculumResource"("schoolId", "adoptionId");
-- CreateIndex
CREATE INDEX "StudentLearningObservation_schoolId_enrollmentId_competency_idx" ON "StudentLearningObservation"("schoolId", "enrollmentId", "competencyCode", "observedOn");
-- CreateIndex
CREATE UNIQUE INDEX "StudentLearningObservation_schoolId_requestKey_key" ON "StudentLearningObservation"("schoolId", "requestKey");
-- CreateIndex
CREATE UNIQUE INDEX "SchoolClass_id_schoolId_key" ON "SchoolClass"("id", "schoolId");
-- CreateIndex
CREATE UNIQUE INDEX "SchoolTerm_id_schoolId_academicYearId_key" ON "SchoolTerm"("id", "schoolId", "academicYearId");
-- CreateIndex
CREATE UNIQUE INDEX "Section_id_schoolId_classId_key" ON "Section"("id", "schoolId", "classId");
-- CreateIndex
CREATE UNIQUE INDEX "Subject_id_schoolId_key" ON "Subject"("id", "schoolId");
-- AddForeignKey
ALTER TABLE "AcademicProgram" ADD CONSTRAINT "AcademicProgram_schoolCurriculumId_schoolId_fkey" FOREIGN KEY ("schoolCurriculumId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "CurriculumVersion" ADD CONSTRAINT "CurriculumVersion_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "CurriculumTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "CurriculumReview" ADD CONSTRAINT "CurriculumReview_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "CurriculumVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_academicYearId_schoolId_fkey" FOREIGN KEY ("academicYearId", "schoolId") REFERENCES "AcademicYear"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "CurriculumVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_parentId_schoolId_fkey" FOREIGN KEY ("parentId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculumMapping" ADD CONSTRAINT "SchoolCurriculumMapping_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculumMapping" ADD CONSTRAINT "SchoolCurriculumMapping_classId_schoolId_fkey" FOREIGN KEY ("classId", "schoolId") REFERENCES "SchoolClass"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculumMapping" ADD CONSTRAINT "SchoolCurriculumMapping_sectionId_schoolId_classId_fkey" FOREIGN KEY ("sectionId", "schoolId", "classId") REFERENCES "Section"("id", "schoolId", "classId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculumMapping" ADD CONSTRAINT "SchoolCurriculumMapping_subjectId_schoolId_fkey" FOREIGN KEY ("subjectId", "schoolId") REFERENCES "Subject"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculumMapping" ADD CONSTRAINT "SchoolCurriculumMapping_termId_schoolId_academicYearId_fkey" FOREIGN KEY ("termId", "schoolId", "academicYearId") REFERENCES "SchoolTerm"("id", "schoolId", "academicYearId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "SchoolCurriculumOverride" ADD CONSTRAINT "SchoolCurriculumOverride_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "CurriculumResource" ADD CONSTRAINT "CurriculumResource_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "CurriculumVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "CurriculumResource" ADD CONSTRAINT "CurriculumResource_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "StudentLearningObservation" ADD CONSTRAINT "StudentLearningObservation_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId", "schoolId") REFERENCES "SchoolCurriculum"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "StudentLearningObservation" ADD CONSTRAINT "StudentLearningObservation_enrollmentId_schoolId_academicY_fkey" FOREIGN KEY ("enrollmentId", "schoolId", "academicYearId") REFERENCES "StudentEnrollment"("id", "schoolId", "academicYearId") ON DELETE RESTRICT ON UPDATE CASCADE;
-- RenameIndex
ALTER INDEX "PeriodTemplateAssignment_schoolId_academicYearId_classId_sectio" RENAME TO "PeriodTemplateAssignment_schoolId_academicYearId_classId_se_idx";
-- RenameIndex
ALTER INDEX "PeriodTemplateAssignment_templateId_classId_sectionId_effective" RENAME TO "PeriodTemplateAssignment_templateId_classId_sectionId_effec_key";
-- RenameIndex
ALTER INDEX "SubjectTimetableRequirement_academicYearId_classId_subjectId_ke" RENAME TO "SubjectTimetableRequirement_academicYearId_classId_subjectI_key";
-- RenameIndex
ALTER INDEX "Syllabus_schoolId_academicYearId_classId_subjectId_termId_statu" RENAME TO "Syllabus_schoolId_academicYearId_classId_subjectId_termId_s_idx";
-- RenameIndex
ALTER INDEX "Syllabus_schoolId_academicYearId_classId_subjectId_termId_versi" RENAME TO "Syllabus_schoolId_academicYearId_classId_subjectId_termId_v_key";
-- RenameIndex
ALTER INDEX "SyllabusLesson_schoolId_academicYearId_classId_subjectId_termId" RENAME TO "SyllabusLesson_schoolId_academicYearId_classId_subjectId_te_idx";
-- RenameIndex
ALTER INDEX "SyllabusTopic_schoolId_academicYearId_classId_subjectId_termId_" RENAME TO "SyllabusTopic_schoolId_academicYearId_classId_subjectId_ter_idx";
-- RenameIndex
ALTER INDEX "TeacherAvailability_academicYearId_teacherId_weekday_periodSlot" RENAME TO "TeacherAvailability_academicYearId_teacherId_weekday_period_key";
-- RenameIndex
ALTER INDEX "TimetableEntry_timetablePlanId_sectionId_weekday_periodSlotId_k" RENAME TO "TimetableEntry_timetablePlanId_sectionId_weekday_periodSlot_key";
-- RenameIndex
ALTER INDEX "TimetablePlan_schoolId_academicYearId_classId_sectionId_status_" RENAME TO "TimetablePlan_schoolId_academicYearId_classId_sectionId_sta_idx";
;

ALTER TABLE "CurriculumVersion" ADD CONSTRAINT "CurriculumVersion_lifecycle" CHECK ("status" IN ('DRAFT','IN_REVIEW','APPROVED','PUBLISHED','ARCHIVED'));
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_source" CHECK ("sourceType" IN ('SCHOOL_OWNED','DAVI_STANDARD','HYBRID'));
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_lifecycle" CHECK ("status" IN ('DRAFT','IN_REVIEW','APPROVED','ARCHIVED'));
ALTER TABLE "SchoolCurriculum" ADD CONSTRAINT "SchoolCurriculum_master_source" CHECK (("sourceType"='SCHOOL_OWNED') OR "versionId" IS NOT NULL);
ALTER TABLE "CurriculumResource" ADD CONSTRAINT "CurriculumResource_visibility_owner" CHECK (("visibility"='GLOBAL' AND "schoolId" IS NULL AND "adoptionId" IS NULL AND "versionId" IS NOT NULL) OR ("visibility"='SCHOOL_PRIVATE' AND "schoolId" IS NOT NULL AND "adoptionId" IS NOT NULL));
ALTER TABLE "StudentLearningObservation" ADD CONSTRAINT "StudentLearningObservation_progression" CHECK ("progression" IN ('NOT_INTRODUCED','INTRODUCED','PRACTICING','DEVELOPING','INDEPENDENT','MASTERED'));
CREATE FUNCTION curriculum_version_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD."status" IN ('APPROVED','PUBLISHED','ARCHIVED') AND (NEW."content" IS DISTINCT FROM OLD."content" OR NEW."templateId"<>OLD."templateId" OR NEW."label"<>OLD."label") THEN RAISE EXCEPTION 'Approved curriculum versions are immutable'; END IF;
 IF OLD."status"='PUBLISHED' AND NEW."status" NOT IN ('PUBLISHED','ARCHIVED') THEN RAISE EXCEPTION 'Published curriculum cannot return to draft'; END IF;
 IF OLD."status"='ARCHIVED' AND NEW."status"<>'ARCHIVED' THEN RAISE EXCEPTION 'Archived curriculum is immutable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER curriculum_version_immutable BEFORE UPDATE ON "CurriculumVersion" FOR EACH ROW EXECUTE FUNCTION curriculum_version_immutable();
CREATE FUNCTION school_curriculum_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD."status" IN ('APPROVED','ARCHIVED') AND (NEW."content" IS DISTINCT FROM OLD."content" OR NEW."versionId" IS DISTINCT FROM OLD."versionId" OR NEW."sourceType"<>OLD."sourceType" OR NEW."academicYearId"<>OLD."academicYearId" OR NEW."schoolId"<>OLD."schoolId") THEN RAISE EXCEPTION 'Approved school curriculum is immutable; create a new adoption draft'; END IF;
 IF OLD."status" IN ('APPROVED','ARCHIVED') AND NEW."status" NOT IN ('APPROVED','ARCHIVED') THEN RAISE EXCEPTION 'Approved school curriculum cannot return to draft'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER school_curriculum_immutable BEFORE UPDATE ON "SchoolCurriculum" FOR EACH ROW EXECUTE FUNCTION school_curriculum_immutable();

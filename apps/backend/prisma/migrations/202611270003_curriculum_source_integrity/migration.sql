CREATE UNIQUE INDEX "Syllabus_id_schoolId_key" ON "Syllabus"("id","schoolId");
CREATE TABLE "CurriculumSourceDocument" ("id" TEXT NOT NULL PRIMARY KEY,"schoolId" TEXT NOT NULL,"adoptionId" TEXT NOT NULL,"syllabusId" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX "CurriculumSourceDocument_adoptionId_syllabusId_key" ON "CurriculumSourceDocument"("adoptionId","syllabusId");
CREATE INDEX "CurriculumSourceDocument_schoolId_syllabusId_idx" ON "CurriculumSourceDocument"("schoolId","syllabusId");
ALTER TABLE "CurriculumSourceDocument" ADD CONSTRAINT "CurriculumSourceDocument_adoptionId_schoolId_fkey" FOREIGN KEY ("adoptionId","schoolId") REFERENCES "SchoolCurriculum"("id","schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CurriculumSourceDocument" ADD CONSTRAINT "CurriculumSourceDocument_syllabusId_schoolId_fkey" FOREIGN KEY ("syllabusId","schoolId") REFERENCES "Syllabus"("id","schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

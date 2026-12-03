ALTER TABLE "CurriculumResource" ADD COLUMN "sourceResourceId" TEXT;
ALTER TABLE "CurriculumResource" ADD CONSTRAINT "CurriculumResource_sourceResourceId_fkey" FOREIGN KEY ("sourceResourceId") REFERENCES "CurriculumResource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

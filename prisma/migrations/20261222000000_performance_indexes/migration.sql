-- CreateIndex
CREATE INDEX "CourseOffering_semesterId_isOpen_idx" ON "CourseOffering"("semesterId", "isOpen");

-- CreateIndex
CREATE INDEX "Registration_offeringId_status_idx" ON "Registration"("offeringId", "status");

-- CreateIndex
CREATE INDEX "Registration_semesterId_status_idx" ON "Registration"("semesterId", "status");

-- CreateIndex
CREATE INDEX "Registration_studentId_semesterId_status_idx" ON "Registration"("studentId", "semesterId", "status");

-- CreateIndex
CREATE INDEX "AddDropRequest_studentId_offeringId_status_idx" ON "AddDropRequest"("studentId", "offeringId", "status");

-- CreateIndex
CREATE INDEX "AcademicHold_studentId_isActive_isBlocking_idx" ON "AcademicHold"("studentId", "isActive", "isBlocking");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_action_createdAt_idx" ON "ActivityLog"("action", "createdAt");

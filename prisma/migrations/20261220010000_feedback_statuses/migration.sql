-- Safely transition FeedbackStatus enum from (OPEN, IN_REVIEW, RESOLVED)
-- to (SUBMITTED, UNDER_REVIEW, RESPONDED, RESOLVED)
CREATE TYPE "FeedbackStatus_new" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'RESPONDED', 'RESOLVED');

ALTER TABLE "Feedback" ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "Feedback"
  ALTER COLUMN "status" TYPE "FeedbackStatus_new"
  USING (
    CASE "status"::text
      WHEN 'OPEN' THEN 'SUBMITTED'
      WHEN 'IN_REVIEW' THEN 'UNDER_REVIEW'
      WHEN 'RESOLVED' THEN 'RESOLVED'
      ELSE 'SUBMITTED'
    END::"FeedbackStatus_new"
  );

DROP TYPE "FeedbackStatus";
ALTER TYPE "FeedbackStatus_new" RENAME TO "FeedbackStatus";

ALTER TABLE "Feedback" ALTER COLUMN "status" SET DEFAULT 'SUBMITTED';

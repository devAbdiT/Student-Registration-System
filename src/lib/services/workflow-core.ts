/**
 * Pure, DB-free workflow helpers for waitlist ordering, add/drop approvals,
 * and grade sheet state transitions.
 */

export interface WaitlistCandidate {
  id: string;
  studentId: string;
  position: number;
  status: "WAITING" | "PROMOTED" | "EXPIRED" | "CANCELLED";
  userStatus: "PENDING" | "ACTIVE" | "DEACTIVATED";
  hasBlockingHold: boolean;
}

/**
 * Picks the first eligible WAITING student ordered by lowest position number.
 * Skips students who are inactive or have an active blocking hold.
 */
export function selectNextEligibleWaitlistCandidate(
  entries: WaitlistCandidate[]
): WaitlistCandidate | null {
  const ordered = [...entries]
    .filter((e) => e.status === "WAITING")
    .sort((a, b) => a.position - b.position);

  return (
    ordered.find(
      (entry) => entry.userStatus === "ACTIVE" && !entry.hasBlockingHold
    ) ?? null
  );
}

export type AddDropWorkflowStatus =
  | "PENDING_ADVISOR"
  | "PENDING_HEAD"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type AddDropWorkflowStage = "ADVISOR" | "DEPARTMENT_HEAD";
export type AddDropWorkflowDecision = "APPROVED" | "REJECTED";

/**
 * Enforces the two-level add/drop approval state machine:
 * - Department head cannot skip advisor approval.
 * - Terminal states (APPROVED, REJECTED, CANCELLED) cannot transition again.
 */
export function resolveAddDropTransition(params: {
  currentStatus: AddDropWorkflowStatus;
  stage: AddDropWorkflowStage;
  decision: AddDropWorkflowDecision;
}):
  | { ok: true; nextStatus: AddDropWorkflowStatus }
  | { ok: false; reason: string } {
  const { currentStatus, stage, decision } = params;

  if (stage === "ADVISOR") {
    if (currentStatus !== "PENDING_ADVISOR") {
      return {
        ok: false,
        reason: `Request is ${currentStatus} and is not awaiting advisor review.`,
      };
    }
    return {
      ok: true,
      nextStatus: decision === "APPROVED" ? "PENDING_HEAD" : "REJECTED",
    };
  }

  // Stage 2: Department Head
  if (currentStatus === "PENDING_ADVISOR") {
    return {
      ok: false,
      reason: "Advisor approval is required before department head review.",
    };
  }
  if (currentStatus !== "PENDING_HEAD") {
    return {
      ok: false,
      reason: `Request is ${currentStatus} and is not awaiting department head review.`,
    };
  }

  return {
    ok: true,
    nextStatus: decision === "APPROVED" ? "APPROVED" : "REJECTED",
  };
}

export type GradeSheetWorkflowStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "APPROVED"
  | "PUBLISHED"
  | "RETURNED";

export type GradeSheetAction = "EDIT" | "SUBMIT" | "APPROVE" | "RETURN" | "PUBLISH";

/**
 * Defines allowed actions for each GradeSheet status.
 */
export function canPerformGradeSheetAction(
  currentStatus: GradeSheetWorkflowStatus,
  action: GradeSheetAction
): boolean {
  switch (action) {
    case "EDIT":
    case "SUBMIT":
      return currentStatus === "DRAFT" || currentStatus === "RETURNED";
    case "APPROVE":
    case "RETURN":
      return currentStatus === "SUBMITTED";
    case "PUBLISH":
      return currentStatus === "APPROVED";
  }
}

export function getNextGradeSheetStatus(
  currentStatus: GradeSheetWorkflowStatus,
  action: Exclude<GradeSheetAction, "EDIT">
): GradeSheetWorkflowStatus | null {
  if (!canPerformGradeSheetAction(currentStatus, action)) {
    return null;
  }
  switch (action) {
    case "SUBMIT":
      return "SUBMITTED";
    case "APPROVE":
      return "APPROVED";
    case "RETURN":
      return "RETURNED";
    case "PUBLISH":
      return "PUBLISHED";
  }
}

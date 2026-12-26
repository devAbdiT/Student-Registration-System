/**
 * Pure, DB-free admin tool helpers: acting delegation expiry, semester rollover
 * dry-run planner, last-admin guard, and retention cutoff calculation (Phase P8).
 */

export function isDelegationActive(
  delegation: { isActive: boolean; startsAt: Date; endsAt: Date },
  now: Date
): boolean {
  if (!delegation.isActive) return false;
  return (
    delegation.startsAt.getTime() <= now.getTime() &&
    delegation.endsAt.getTime() >= now.getTime()
  );
}

export function canRemoveAdmin(params: {
  activeAdminCount: number;
  targetIsActiveAdmin: boolean;
}): { allowed: boolean; reason?: string } {
  if (params.targetIsActiveAdmin && params.activeAdminCount <= 1) {
    return {
      allowed: false,
      reason: "Cannot remove or deactivate the last active administrator.",
    };
  }
  return { allowed: true };
}

export interface RolloverSnapshot {
  unpublishedGradeSheets: number;
  eligibleStudentsForPromotion: number;
  activeHoldsToCarryOver: number;
}

export interface RolloverPlan {
  canExecute: boolean;
  warnings: string[];
  unpublishedGradeSheets: number;
  promotedStudents: number;
  carriedOverHolds: number;
}

/**
 * Computes a semester rollover plan WITHOUT mutating any records (dry-run safe).
 */
export function planSemesterRollover(snapshot: RolloverSnapshot): RolloverPlan {
  const warnings: string[] = [];

  if (snapshot.unpublishedGradeSheets > 0) {
    warnings.push(
      `${snapshot.unpublishedGradeSheets} grade sheet(s) are not published yet.`
    );
  }
  if (snapshot.activeHoldsToCarryOver > 0) {
    warnings.push(
      `${snapshot.activeHoldsToCarryOver} active academic hold(s) will carry over to the new semester.`
    );
  }

  return {
    canExecute: snapshot.unpublishedGradeSheets === 0,
    warnings,
    unpublishedGradeSheets: snapshot.unpublishedGradeSheets,
    promotedStudents: snapshot.eligibleStudentsForPromotion,
    carriedOverHolds: snapshot.activeHoldsToCarryOver,
  };
}

export function buildRetentionCutoffDate(params: {
  now: Date;
  retentionYears: number;
}): Date {
  const cutoff = new Date(params.now.getTime());
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - Math.max(1, params.retentionYears));
  return cutoff;
}

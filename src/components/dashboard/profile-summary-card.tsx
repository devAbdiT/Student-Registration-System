import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/navigation";
import type { UserProfileDetails } from "@/lib/profile";

export function ProfileSummaryCard({
  profile,
}: {
  profile: UserProfileDetails;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile Details</CardTitle>
        <CardDescription>
          Your active account and institutional profile loaded from the database.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <p className="text-muted-foreground">Full Name</p>
          <p className="font-medium text-foreground">{profile.name}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Email</p>
          <p className="font-medium text-foreground">{profile.email}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Institutional ID</p>
          <p className="font-medium text-foreground">
            {profile.institutionalId ?? "Not assigned"}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Role</p>
          <p className="font-medium text-foreground">
            {ROLE_LABELS[profile.role]}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Account Status</p>
          <span className="inline-flex rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground">
            {profile.status}
          </span>
        </div>
        <div>
          <p className="text-muted-foreground">Email Verification</p>
          <p className="font-medium text-foreground">
            {profile.emailVerified ? "Verified" : "Unverified"}
          </p>
        </div>

        {profile.studentProfile && (
          <>
            <div>
              <p className="text-muted-foreground">Department</p>
              <p className="font-medium text-foreground">
                {profile.studentProfile.department.name} (
                {profile.studentProfile.department.code})
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Admission Year</p>
              <p className="font-medium text-foreground">
                {profile.studentProfile.admissionYear}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Year Level &amp; Program</p>
              <p className="font-medium text-foreground">
                Year {profile.studentProfile.yearLevel} ·{" "}
                {profile.studentProfile.programType}
              </p>
            </div>
          </>
        )}

        {profile.instructorProfile && (
          <>
            <div>
              <p className="text-muted-foreground">Department</p>
              <p className="font-medium text-foreground">
                {profile.instructorProfile.department.name} (
                {profile.instructorProfile.department.code})
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Academic Rank</p>
              <p className="font-medium text-foreground">
                {profile.instructorProfile.academicRank ?? "Not set"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Office &amp; Advisees</p>
              <p className="font-medium text-foreground">
                {profile.instructorProfile.officeLocation ?? "Not set"} ·{" "}
                {profile.instructorProfile._count.advisorAssignments} active
                advisee(s)
              </p>
            </div>
            {profile.instructorProfile.departmentHeadAssignments.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-muted-foreground">Department Head Of</p>
                <p className="font-medium text-foreground">
                  {profile.instructorProfile.departmentHeadAssignments
                    .map((a) => `${a.department.name} (${a.department.code})`)
                    .join(", ")}
                </p>
              </div>
            )}
          </>
        )}

        {profile.staffProfile && (
          <>
            <div>
              <p className="text-muted-foreground">Job Title</p>
              <p className="font-medium text-foreground">
                {profile.staffProfile.jobTitle ?? "Not set"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Department</p>
              <p className="font-medium text-foreground">
                {profile.staffProfile.department
                  ? `${profile.staffProfile.department.name} (${profile.staffProfile.department.code})`
                  : "Central Office"}
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

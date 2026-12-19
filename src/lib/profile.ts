import { prisma } from "@/lib/prisma";

export async function getUserProfileDetails(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      institutionalId: true,
      role: true,
      status: true,
      emailVerified: true,
      createdAt: true,
      studentProfile: {
        select: {
          admissionYear: true,
          yearLevel: true,
          programType: true,
          department: { select: { code: true, name: true } },
        },
      },
      instructorProfile: {
        select: {
          academicRank: true,
          officeLocation: true,
          department: { select: { code: true, name: true } },
          departmentHeadAssignments: {
            where: { isActive: true },
            select: { department: { select: { code: true, name: true } } },
          },
          _count: {
            select: {
              advisorAssignments: { where: { isActive: true } },
            },
          },
        },
      },
      staffProfile: {
        select: {
          jobTitle: true,
          department: { select: { code: true, name: true } },
        },
      },
    },
  });
}

export type UserProfileDetails = NonNullable<
  Awaited<ReturnType<typeof getUserProfileDetails>>
>;

import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import {
  Group,
  GroupMembership,
  SavingsChallenge,
  DepositTransaction,
} from "@/lib/models";
import { HttpError } from "@/lib/api-error";
import {
  CHALLENGE_DAYS,
  CHALLENGE_TOTAL_PKR,
  calculatePercent,
  calculateStreak,
  isValidObjectId,
} from "@/lib/utils";

export interface MemberProgressDTO {
  userId: string;
  name: string;
  email: string;
  profileImage: string;
  role: "admin" | "member";
  isOwner: boolean;
  joinedAt: string;
  challengeId: string | null;
  totalSaved: number;
  remainingAmount: number;
  completedCount: number;
  remainingCount: number;
  targetAmount: number;
  completionPercentage: number;
  lastDepositAt: string | null;
  status: string;
}

export interface GroupSummaryDTO {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  inviteCode: string;
  createdAt: string;
  role: "admin" | "member";
  isOwner: boolean;
  memberCount: number;
  totalGroupSaved: number;
  groupTarget: number;
  groupCompletionPercentage: number;
  mySaved: number;
  myCompletedCount: number;
  myCompletionPercentage: number;
}

export interface GroupDetailDTO {
  group: {
    id: string;
    name: string;
    description: string;
    ownerId: string;
    inviteCode: string;
    createdAt: string;
    myRole: "admin" | "member";
    isOwner: boolean;
  };
  stats: {
    totalGroupSaved: number;
    memberCount: number;
    groupTarget: number;
    groupCompletionPercentage: number;
    totalCompletedNumbers: number;
    totalPossibleNumbers: number;
  };
  members: MemberProgressDTO[];
}

export async function requireGroupMembership(groupId: string, userId: string) {
  if (!isValidObjectId(groupId)) {
    throw new HttpError(400, "Invalid group ID.");
  }
  await connectDB();

  const membership = await GroupMembership.findOne({
    groupId: new mongoose.Types.ObjectId(groupId),
    userId: new mongoose.Types.ObjectId(userId),
  }).lean();

  if (!membership) {
    throw new HttpError(403, "You do not have access to this group.");
  }

  return membership;
}

export async function getUserGroupsSummary(userId: string): Promise<GroupSummaryDTO[]> {
  await connectDB();
  const userObjId = new mongoose.Types.ObjectId(userId);

  const memberships = await GroupMembership.find({ userId: userObjId })
    .populate("groupId")
    .sort({ joinedAt: -1 })
    .lean();

  if (memberships.length === 0) return [];

  const groupIds = memberships
    .map((m) => {
      const g = m.groupId as unknown as { _id?: mongoose.Types.ObjectId } | null;
      return g?._id;
    })
    .filter((id): id is mongoose.Types.ObjectId => Boolean(id));

  // Aggregation: group-level totals
  const [groupStats, myStats] = await Promise.all([
    SavingsChallenge.aggregate<{
      _id: mongoose.Types.ObjectId;
      totalGroupSaved: number;
      groupTarget: number;
      memberChallenges: number;
    }>([
      { $match: { groupId: { $in: groupIds } } },
      {
        $group: {
          _id: "$groupId",
          totalGroupSaved: { $sum: "$totalSaved" },
          groupTarget: { $sum: "$targetAmount" },
          memberChallenges: { $sum: 1 },
        },
      },
    ]),
    SavingsChallenge.find({
      groupId: { $in: groupIds },
      userId: userObjId,
    })
      .select("groupId totalSaved completedCount targetAmount")
      .lean(),
  ]);

  const memberCounts = await GroupMembership.aggregate<{
    _id: mongoose.Types.ObjectId;
    count: number;
  }>([
    { $match: { groupId: { $in: groupIds } } },
    { $group: { _id: "$groupId", count: { $sum: 1 } } },
  ]);

  const statsMap = new Map(groupStats.map((s) => [s._id.toString(), s]));
  const myMap = new Map(myStats.map((s) => [s.groupId.toString(), s]));
  const countMap = new Map(memberCounts.map((c) => [c._id.toString(), c.count]));

  return memberships
    .map((m) => {
      const group = m.groupId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        description?: string;
        ownerId: mongoose.Types.ObjectId;
        inviteCode: string;
        createdAt: Date;
      } | null;
      if (!group?._id) return null;

      const gid = group._id.toString();
      const gs = statsMap.get(gid);
      const mine = myMap.get(gid);
      const memberCount = countMap.get(gid) ?? 1;
      const totalGroupSaved = gs?.totalGroupSaved ?? 0;
      const groupTarget =
        gs?.groupTarget && gs.groupTarget > 0
          ? gs.groupTarget
          : memberCount * CHALLENGE_TOTAL_PKR;
      const mySaved = mine?.totalSaved ?? 0;
      const myTarget = mine?.targetAmount ?? CHALLENGE_TOTAL_PKR;
      const myCompletedCount = mine?.completedCount ?? 0;

      return {
        id: gid,
        name: group.name,
        description: group.description ?? "",
        ownerId: group.ownerId.toString(),
        inviteCode: group.inviteCode,
        createdAt: group.createdAt.toISOString(),
        role: m.role,
        isOwner: group.ownerId.toString() === userId,
        memberCount,
        totalGroupSaved,
        groupTarget,
        groupCompletionPercentage: calculatePercent(totalGroupSaved, groupTarget),
        mySaved,
        myCompletedCount,
        myCompletionPercentage: calculatePercent(mySaved, myTarget),
      } satisfies GroupSummaryDTO;
    })
    .filter((item): item is GroupSummaryDTO => item !== null);
}

export async function getGroupDashboardData(
  groupId: string,
  requesterUserId: string
): Promise<GroupDetailDTO> {
  const myMembership = await requireGroupMembership(groupId, requesterUserId);
  const groupObjId = new mongoose.Types.ObjectId(groupId);

  const group = await Group.findById(groupObjId).lean();
  if (!group) {
    throw new HttpError(404, "Group not found.");
  }

  // MongoDB aggregation pipeline to join memberships, users, and challenge stats efficiently
  const membersAgg = await GroupMembership.aggregate<{
    userId: mongoose.Types.ObjectId;
    role: "admin" | "member";
    joinedAt: Date;
    user: {
      name: string;
      email: string;
      profileImage?: string;
    };
    challenge?: {
      _id: mongoose.Types.ObjectId;
      totalSaved: number;
      completedCount: number;
      targetAmount: number;
      lastDepositAt?: Date | null;
      status: string;
    };
  }>([
    { $match: { groupId: groupObjId } },
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1, email: 1, profileImage: 1 } }],
        as: "user",
      },
    },
    { $unwind: "$user" },
    {
      $lookup: {
        from: "savingschallenges",
        let: { gId: "$groupId", uId: "$userId" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$groupId", "$$gId"] },
                  { $eq: ["$userId", "$$uId"] },
                ],
              },
            },
          },
          {
            $project: {
              totalSaved: 1,
              completedCount: 1,
              targetAmount: 1,
              lastDepositAt: 1,
              status: 1,
            },
          },
        ],
        as: "challenge",
      },
    },
    {
      $unwind: {
        path: "$challenge",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $sort: {
        "challenge.totalSaved": -1,
        joinedAt: 1,
      },
    },
  ]);

  const ownerIdStr = group.ownerId.toString();

  const members: MemberProgressDTO[] = membersAgg.map((m) => {
    const targetAmount = m.challenge?.targetAmount ?? CHALLENGE_TOTAL_PKR;
    const totalSaved = m.challenge?.totalSaved ?? 0;
    const completedCount = m.challenge?.completedCount ?? 0;
    return {
      userId: m.userId.toString(),
      name: m.user.name,
      email: m.user.email,
      profileImage: m.user.profileImage ?? "",
      role: m.role,
      isOwner: m.userId.toString() === ownerIdStr,
      joinedAt: m.joinedAt.toISOString(),
      challengeId: m.challenge?._id?.toString() ?? null,
      totalSaved,
      remainingAmount: Math.max(0, targetAmount - totalSaved),
      completedCount,
      remainingCount: Math.max(0, CHALLENGE_DAYS - completedCount),
      targetAmount,
      completionPercentage: calculatePercent(totalSaved, targetAmount),
      lastDepositAt: m.challenge?.lastDepositAt
        ? new Date(m.challenge.lastDepositAt).toISOString()
        : null,
      status: m.challenge?.status ?? "active",
    };
  });

  const totalGroupSaved = members.reduce((sum, m) => sum + m.totalSaved, 0);
  const groupTarget = members.reduce((sum, m) => sum + m.targetAmount, 0);
  const totalCompletedNumbers = members.reduce((sum, m) => sum + m.completedCount, 0);
  const totalPossibleNumbers = members.length * CHALLENGE_DAYS;

  return {
    group: {
      id: group._id.toString(),
      name: group.name,
      description: group.description ?? "",
      ownerId: ownerIdStr,
      inviteCode: group.inviteCode,
      createdAt: group.createdAt.toISOString(),
      myRole: myMembership.role,
      isOwner: ownerIdStr === requesterUserId,
    },
    stats: {
      totalGroupSaved,
      memberCount: members.length,
      groupTarget,
      groupCompletionPercentage: calculatePercent(totalGroupSaved, groupTarget),
      totalCompletedNumbers,
      totalPossibleNumbers,
    },
    members,
  };
}

export async function getMemberChallengeDetail(
  groupId: string,
  targetUserId: string,
  requesterUserId: string
) {
  await requireGroupMembership(groupId, requesterUserId);

  if (!isValidObjectId(targetUserId)) {
    throw new HttpError(400, "Invalid member ID.");
  }

  const groupObjId = new mongoose.Types.ObjectId(groupId);
  const targetObjId = new mongoose.Types.ObjectId(targetUserId);

  const [group, membership] = await Promise.all([
    Group.findById(groupObjId).select("name ownerId inviteCode").lean(),
    GroupMembership.findOne({ groupId: groupObjId, userId: targetObjId })
      .populate("userId", "name email profileImage createdAt")
      .lean(),
  ]);

  if (!group || !membership) {
    throw new HttpError(404, "Member not found in this group.");
  }

  let challenge = await SavingsChallenge.findOne({
    groupId: groupObjId,
    userId: targetObjId,
  }).lean();

  if (!challenge) {
    await SavingsChallenge.create({
      groupId: groupObjId,
      userId: targetObjId,
      targetAmount: CHALLENGE_TOTAL_PKR,
      completedNumbers: [],
      totalSaved: 0,
      completedCount: 0,
      status: "active",
    });
    challenge = await SavingsChallenge.findOne({
      groupId: groupObjId,
      userId: targetObjId,
    }).lean();
  }

  if (!challenge) {
    throw new HttpError(500, "Could not initialize savings challenge.");
  }

  const [recentDeposits, reversedNumbersAgg, depositDatesAgg] = await Promise.all([
    DepositTransaction.find({ challengeId: challenge._id })
      .sort({ depositedAt: -1 })
      .limit(15)
      .lean(),
    DepositTransaction.distinct("number", {
      challengeId: challenge._id,
      status: "reversed",
    }),
    DepositTransaction.find({
      challengeId: challenge._id,
      status: "completed",
    })
      .select("depositedAt")
      .sort({ depositedAt: -1 })
      .limit(400)
      .lean(),
  ]);

  const user = membership.userId as unknown as {
    _id: mongoose.Types.ObjectId;
    name: string;
    email: string;
    profileImage?: string;
  };

  const completedSet = new Set(challenge.completedNumbers);
  const reversedOnlyNumbers = (reversedNumbersAgg as number[]).filter(
    (n) => !completedSet.has(n)
  );

  const streak = calculateStreak(depositDatesAgg.map((d) => d.depositedAt));
  const totalSaved = challenge.totalSaved ?? 0;
  const completedCount = challenge.completedCount ?? challenge.completedNumbers.length;
  const targetAmount = challenge.targetAmount ?? CHALLENGE_TOTAL_PKR;

  return {
    group: {
      id: group._id.toString(),
      name: group.name,
      inviteCode: group.inviteCode,
    },
    member: {
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      profileImage: user.profileImage ?? "",
      role: membership.role,
      joinedAt: membership.joinedAt.toISOString(),
      isSelf: user._id.toString() === requesterUserId,
    },
    challenge: {
      id: challenge._id.toString(),
      targetAmount,
      totalSaved,
      remainingAmount: Math.max(0, targetAmount - totalSaved),
      completedNumbers: [...challenge.completedNumbers].sort((a, b) => a - b),
      reversedNumbers: reversedOnlyNumbers,
      completedCount,
      remainingCount: Math.max(0, CHALLENGE_DAYS - completedCount),
      completionPercentage: calculatePercent(totalSaved, targetAmount),
      currentStreak: streak,
      lastDepositAt: challenge.lastDepositAt
        ? new Date(challenge.lastDepositAt).toISOString()
        : null,
      startDate: new Date(challenge.startDate).toISOString(),
      endDate: new Date(challenge.endDate).toISOString(),
      status: challenge.status,
    },
    recentTransactions: recentDeposits.map((tx) => ({
      id: tx._id.toString(),
      number: tx.number,
      amount: tx.amount,
      note: tx.note ?? "",
      status: tx.status,
      depositedAt: tx.depositedAt.toISOString(),
      reversedAt: tx.reversedAt ? tx.reversedAt.toISOString() : null,
    })),
  };
}

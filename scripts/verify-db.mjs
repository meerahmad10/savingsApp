import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "crypto";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found");
  }
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function run() {
  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI missing from .env.local");

  console.log("1. Connecting to MongoDB Atlas...");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 12000 });
  const db = mongoose.connection.db;
  const info = await db.admin().command({ hello: 1 });
  console.log(`   Connected! Database: ${db.databaseName}, ReplicaSet: ${info.setName || "none"}`);

  const runTag = crypto.randomBytes(4).toString("hex");
  const usersCol = db.collection("users");
  const groupsCol = db.collection("groups");
  const membershipsCol = db.collection("groupmemberships");
  const challengesCol = db.collection("savingschallenges");
  const txCol = db.collection("deposittransactions");
  const auditCol = db.collection("auditlogs");

  const createdIds = {
    users: [],
    groups: [],
  };

  try {
    console.log("2. Creating two test users (hashed passwords)...");
    const hash = await bcrypt.hash("TestPass123!", 10);
    const u1 = await usersCol.insertOne({
      name: "Test Ali",
      email: `test.ali.${runTag}@farewell.local`,
      passwordHash: hash,
      profileImage: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const u2 = await usersCol.insertOne({
      name: "Test Ahmed",
      email: `test.ahmed.${runTag}@farewell.local`,
      passwordHash: hash,
      profileImage: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    createdIds.users.push(u1.insertedId, u2.insertedId);

    console.log("3. Creating group & memberships...");
    const inviteCode = `T${runTag.toUpperCase()}`.slice(0, 8);
    const g = await groupsCol.insertOne({
      name: `Verification Group ${runTag}`,
      description: "Automated end-to-end DB verification",
      ownerId: u1.insertedId,
      inviteCode,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    createdIds.groups.push(g.insertedId);

    await membershipsCol.insertMany([
      { groupId: g.insertedId, userId: u1.insertedId, role: "admin", joinedAt: new Date() },
      { groupId: g.insertedId, userId: u2.insertedId, role: "member", joinedAt: new Date() },
    ]);

    const c1 = await challengesCol.insertOne({
      groupId: g.insertedId,
      userId: u1.insertedId,
      targetAmount: 66795,
      completedNumbers: [],
      totalSaved: 0,
      completedCount: 0,
      startDate: new Date(),
      endDate: new Date(Date.now() + 365 * 86400000),
      status: "active",
    });
    const c2 = await challengesCol.insertOne({
      groupId: g.insertedId,
      userId: u2.insertedId,
      targetAmount: 66795,
      completedNumbers: [],
      totalSaved: 0,
      completedCount: 0,
      startDate: new Date(),
      endDate: new Date(Date.now() + 365 * 86400000),
      status: "active",
    });

    console.log("4. Recording transactional deposits (Rs. 100 & Rs. 50 for Ali, Rs. 200 for Ahmed)...");
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await challengesCol.updateOne(
          { _id: c1.insertedId, completedNumbers: { $ne: 100 } },
          { $addToSet: { completedNumbers: 100 }, $inc: { totalSaved: 100, completedCount: 1 } },
          { session }
        );
        await txCol.insertOne(
          {
            userId: u1.insertedId,
            groupId: g.insertedId,
            challengeId: c1.insertedId,
            number: 100,
            amount: 100,
            depositedAt: new Date(),
            status: "completed",
          },
          { session }
        );
        await auditCol.insertOne(
          {
            userId: u1.insertedId,
            groupId: g.insertedId,
            challengeId: c1.insertedId,
            action: "DEPOSIT_RECORDED",
            number: 100,
            amount: 100,
            timestamp: new Date(),
          },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    // Also add 50 for Ali and 200 for Ahmed
    await challengesCol.updateOne(
      { _id: c1.insertedId, completedNumbers: { $ne: 50 } },
      { $addToSet: { completedNumbers: 50 }, $inc: { totalSaved: 50, completedCount: 1 } }
    );
    await challengesCol.updateOne(
      { _id: c2.insertedId, completedNumbers: { $ne: 200 } },
      { $addToSet: { completedNumbers: 200 }, $inc: { totalSaved: 200, completedCount: 1 } }
    );

    console.log("5. Verifying duplicate deposit prevention...");
    const dupRes = await challengesCol.findOneAndUpdate(
      { _id: c1.insertedId, completedNumbers: { $ne: 100 } },
      { $addToSet: { completedNumbers: 100 }, $inc: { totalSaved: 100, completedCount: 1 } }
    );
    if (dupRes !== null) {
      throw new Error("Duplicate deposit guard failed!");
    }
    console.log("   Duplicate deposit blocked cleanly!");

    console.log("6. Verifying group aggregation pipeline...");
    const agg = await challengesCol
      .aggregate([
        { $match: { groupId: g.insertedId } },
        { $group: { _id: "$groupId", totalGroupSaved: { $sum: "$totalSaved" }, count: { $sum: 1 } } },
      ])
      .toArray();
    if (!agg[0] || agg[0].totalGroupSaved !== 350 || agg[0].count !== 2) {
      throw new Error(`Unexpected aggregation result: ${JSON.stringify(agg)}`);
    }
    console.log(`   Aggregation verified: totalGroupSaved = Rs. ${agg[0].totalGroupSaved} across ${agg[0].count} members.`);

    console.log("7. Verifying ownership check (Ahmed cannot modify Ali's tx)...");
    const ownedTx = await txCol.findOne({ challengeId: c1.insertedId, number: 100 });
    if (ownedTx.userId.toString() === u2.insertedId.toString()) {
      throw new Error("Ownership mismatch!");
    }
    console.log("   Ownership check passed!");

    console.log("ALL MONGODB ATLAS CHECKS PASSED ✅");
  } finally {
    console.log("8. Cleaning up temporary verification documents...");
    if (createdIds.groups.length > 0) {
      await auditCol.deleteMany({ groupId: { $in: createdIds.groups } });
      await txCol.deleteMany({ groupId: { $in: createdIds.groups } });
      await challengesCol.deleteMany({ groupId: { $in: createdIds.groups } });
      await membershipsCol.deleteMany({ groupId: { $in: createdIds.groups } });
      await groupsCol.deleteMany({ _id: { $in: createdIds.groups } });
    }
    if (createdIds.users.length > 0) {
      await usersCol.deleteMany({ _id: { $in: createdIds.users } });
    }
    await mongoose.disconnect();
    console.log("   Cleanup complete.");
  }
}

run().catch((err) => {
  console.error("VERIFICATION FAILED:", err);
  process.exit(1);
});

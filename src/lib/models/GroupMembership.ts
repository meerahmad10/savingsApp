import mongoose, { Schema, type Document, type Model } from "mongoose";

export type GroupRole = "admin" | "member";

export interface IGroupMembership extends Document {
  _id: mongoose.Types.ObjectId;
  groupId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: GroupRole;
  joinedAt: Date;
}

const GroupMembershipSchema = new Schema<IGroupMembership>(
  {
    groupId: {
      type: Schema.Types.ObjectId,
      ref: "Group",
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["admin", "member"],
      default: "member",
      required: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

GroupMembershipSchema.index({ groupId: 1, userId: 1 }, { unique: true });

export const GroupMembership: Model<IGroupMembership> =
  mongoose.models.GroupMembership ||
  mongoose.model<IGroupMembership>("GroupMembership", GroupMembershipSchema);

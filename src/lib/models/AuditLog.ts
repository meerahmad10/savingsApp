import mongoose, { Schema, type Document, type Model } from "mongoose";

export type AuditAction =
  | "DEPOSIT_RECORDED"
  | "DEPOSIT_REVERSED"
  | "GROUP_CREATED"
  | "MEMBER_JOINED"
  | "MEMBER_REMOVED"
  | "MEMBER_LEFT"
  | "OWNERSHIP_TRANSFERRED"
  | "INVITE_ROTATED";

export interface IAuditLog extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  groupId?: mongoose.Types.ObjectId;
  challengeId?: mongoose.Types.ObjectId;
  action: AuditAction;
  number?: number;
  amount?: number;
  details?: string;
  timestamp: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    groupId: {
      type: Schema.Types.ObjectId,
      ref: "Group",
      index: true,
    },
    challengeId: {
      type: Schema.Types.ObjectId,
      ref: "SavingsChallenge",
      index: true,
    },
    action: {
      type: String,
      enum: [
        "DEPOSIT_RECORDED",
        "DEPOSIT_REVERSED",
        "GROUP_CREATED",
        "MEMBER_JOINED",
        "MEMBER_REMOVED",
        "MEMBER_LEFT",
        "OWNERSHIP_TRANSFERRED",
        "INVITE_ROTATED",
      ],
      required: true,
      index: true,
    },
    number: {
      type: Number,
      min: 1,
      max: 365,
    },
    amount: {
      type: Number,
      min: 0,
    },
    details: {
      type: String,
      maxlength: 300,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
  },
  {
    timestamps: false,
  }
);

AuditLogSchema.index({ groupId: 1, timestamp: -1 });
AuditLogSchema.index({ challengeId: 1, timestamp: -1 });

export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);

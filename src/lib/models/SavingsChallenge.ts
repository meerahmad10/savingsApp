import mongoose, { Schema, type Document, type Model } from "mongoose";
import { CHALLENGE_TOTAL_PKR } from "@/lib/utils";

export type ChallengeStatus = "active" | "completed" | "archived";

export interface ISavingsChallenge extends Document {
  _id: mongoose.Types.ObjectId;
  groupId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  targetAmount: number;
  startDate: Date;
  endDate: Date;
  completedNumbers: number[];
  totalSaved: number;
  completedCount: number;
  lastDepositAt?: Date | null;
  status: ChallengeStatus;
  createdAt: Date;
  updatedAt: Date;
}

const SavingsChallengeSchema = new Schema<ISavingsChallenge>(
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
    targetAmount: {
      type: Number,
      default: CHALLENGE_TOTAL_PKR,
      required: true,
      min: 1,
    },
    startDate: {
      type: Date,
      default: Date.now,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
      default: () => {
        const d = new Date();
        d.setDate(d.getDate() + 365);
        return d;
      },
    },
    completedNumbers: {
      type: [Number],
      default: [],
      validate: {
        validator: (arr: number[]) =>
          arr.every((n) => Number.isInteger(n) && n >= 1 && n <= 365),
        message: "Completed numbers must be integers between 1 and 365",
      },
    },
    totalSaved: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 365,
    },
    lastDepositAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["active", "completed", "archived"],
      default: "active",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

SavingsChallengeSchema.index({ groupId: 1, userId: 1 }, { unique: true });
SavingsChallengeSchema.index({ groupId: 1, totalSaved: -1 });
SavingsChallengeSchema.index({ groupId: 1, completedCount: -1 });

export const SavingsChallenge: Model<ISavingsChallenge> =
  mongoose.models.SavingsChallenge ||
  mongoose.model<ISavingsChallenge>("SavingsChallenge", SavingsChallengeSchema);

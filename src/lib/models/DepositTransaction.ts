import mongoose, { Schema, type Document, type Model } from "mongoose";

export type DepositStatus = "completed" | "reversed";

export interface IDepositTransaction extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  groupId: mongoose.Types.ObjectId;
  challengeId: mongoose.Types.ObjectId;
  number: number;
  amount: number;
  note?: string;
  depositedAt: Date;
  reversedAt?: Date | null;
  status: DepositStatus;
}

const DepositTransactionSchema = new Schema<IDepositTransaction>(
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
      required: true,
      index: true,
    },
    challengeId: {
      type: Schema.Types.ObjectId,
      ref: "SavingsChallenge",
      required: true,
      index: true,
    },
    number: {
      type: Number,
      required: true,
      min: [1, "Number must be between 1 and 365"],
      max: [365, "Number must be between 1 and 365"],
      validate: {
        validator: Number.isInteger,
        message: "Deposit number must be an integer",
      },
    },
    amount: {
      type: Number,
      required: true,
      min: [1, "Amount must be at least Rs. 1"],
      max: [365, "Amount cannot exceed Rs. 365"],
    },
    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: [200, "Note cannot exceed 200 characters"],
    },
    depositedAt: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    reversedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["completed", "reversed"],
      default: "completed",
      required: true,
    },
  },
  {
    timestamps: false,
  }
);

// Prevent duplicate ACTIVE deposits for the same number in the same challenge.
// Using a partial filter allows a number to be re-deposited if a prior deposit was reversed.
DepositTransactionSchema.index(
  { challengeId: 1, number: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "completed" },
    name: "unique_active_challenge_number",
  }
);

DepositTransactionSchema.index({ groupId: 1, depositedAt: -1 });
DepositTransactionSchema.index({ userId: 1, depositedAt: -1 });

export const DepositTransaction: Model<IDepositTransaction> =
  mongoose.models.DepositTransaction ||
  mongoose.model<IDepositTransaction>("DepositTransaction", DepositTransactionSchema);

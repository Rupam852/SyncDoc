import mongoose, { Document, Schema } from 'mongoose';

export type OtpPurpose = 'signup' | 'forgot-password';

export interface IOtpCode extends Document {
  email: string;
  purpose: OtpPurpose;
  otpHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

const OtpCodeSchema = new Schema<IOtpCode>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: { type: String, enum: ['signup', 'forgot-password'], required: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

OtpCodeSchema.index({ email: 1, purpose: 1 });

export const OtpCode = mongoose.model<IOtpCode>('OtpCode', OtpCodeSchema);

// OtpCode Schema: stores hashed/timed 6-digit OTP codes with TTL index.

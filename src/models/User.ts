import mongoose, { Schema, type Model } from "mongoose";

// A site account: signed up with email and password, or with Google. Saved jobs are kept by job slug.
export interface IUser {
  email: string;
  name: string;
  // "scrypt$<salt>$<hash>" for password accounts; empty for Google-only accounts.
  passwordHash: string;
  googleId: string;
  // Google profile photo address, refreshed on each Google sign-in.
  picture: string;
  savedJobs: string[];
  createdAt: Date;
  lastLoginAt: Date;
}

const UserSchema = new Schema<IUser>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, default: "" },
  passwordHash: { type: String, default: "" },
  googleId: { type: String, default: "" },
  picture: { type: String, default: "" },
  savedJobs: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: Date.now },
});

export const User = (mongoose.models.User as Model<IUser>) || mongoose.model<IUser>("User", UserSchema);

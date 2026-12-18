import mongoose, { Schema, models, type Types } from "mongoose";

// A remote job open to people in the US and/or Canada, as the site shows it. Made from a tracked job once its
// description has been read and it passed the remote check (lib/remote.ts); closed when it leaves the company's board.
export interface IJob {
  slug: string;
  tracked: Types.ObjectId;
  company: Types.ObjectId;
  companyName: string;
  companySlug: string;
  companyDomain: string;
  companyLogo: string;
  title: string;
  // Postings of one role in several places share it (see career-pages/normalize roleKey).
  roleKey: string;
  applyUrl: string;
  // Plain text, paragraphs separated by blank lines.
  description: string;
  department: string;
  employmentType: string;
  roles: string[];
  level: string;
  // Where it may be done from: "US", "CA"; states or provinces ("US-TX") when limited to some; time zones or ["any"].
  countries: string[];
  regions: string[];
  timeZones: string[];
  locationLabel: string;
  locations: string[];
  salaryText: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryUnit?: string;
  // The yearly minimum, for the salary filter (hourly pay counts 2,080 hours).
  salaryAnnualMin: number;
  source: string;
  postedAt: Date;
  publishedAt: Date;
  lastSeenAt: Date;
  closedAt?: Date;
  // When a missing description was last asked for again (lib/career-pages/jobs.ts fillDescriptions).
  descriptionTriedAt?: Date;
}

const JobSchema = new Schema<IJob>(
  {
    slug: { type: String, required: true, unique: true },
    tracked: { type: Schema.Types.ObjectId, ref: "TrackedJob", required: true, unique: true },
    company: { type: Schema.Types.ObjectId, ref: "MonitoredCompany", required: true },
    companyName: { type: String, required: true },
    companySlug: { type: String, required: true },
    companyDomain: { type: String, default: "" },
    companyLogo: { type: String, default: "" },
    title: { type: String, required: true },
    roleKey: { type: String, default: "" },
    applyUrl: { type: String, required: true },
    description: { type: String, default: "" },
    department: { type: String, default: "" },
    employmentType: { type: String, default: "" },
    roles: { type: [String], default: [] },
    level: { type: String, default: "mid" },
    countries: { type: [String], default: [] },
    regions: { type: [String], default: [] },
    timeZones: { type: [String], default: ["any"] },
    locationLabel: { type: String, default: "Remote" },
    locations: { type: [String], default: [] },
    salaryText: { type: String, default: "" },
    salaryMin: { type: Number },
    salaryMax: { type: Number },
    salaryCurrency: { type: String },
    salaryUnit: { type: String },
    salaryAnnualMin: { type: Number, default: 0 },
    source: { type: String, default: "" },
    postedAt: { type: Date, required: true },
    publishedAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    closedAt: { type: Date },
    descriptionTriedAt: { type: Date },
  },
  { collection: "jobs", versionKey: false }
);

// Open jobs, newest first, by each filter the pages use.
JobSchema.index({ closedAt: 1, postedAt: -1 });
JobSchema.index({ roles: 1, closedAt: 1, postedAt: -1 });
JobSchema.index({ countries: 1, closedAt: 1, postedAt: -1 });
JobSchema.index({ timeZones: 1, closedAt: 1, postedAt: -1 });
JobSchema.index({ companySlug: 1, closedAt: 1, postedAt: -1 });
JobSchema.index({ company: 1, roleKey: 1, closedAt: 1 });
// Closed jobs are deleted 30 days after closing (their pages 404 from the moment they close).
JobSchema.index({ closedAt: 1 }, { expireAfterSeconds: 30 * 86_400, partialFilterExpression: { closedAt: { $exists: true } } });

export const Job = (models.Job as mongoose.Model<IJob>) || mongoose.model<IJob>("Job", JobSchema);

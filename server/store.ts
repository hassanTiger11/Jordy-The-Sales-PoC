import mongoose, { Schema } from "mongoose";
import type { Workspace } from "../shared/domain.js";
import { config } from "./config.js";
import { demoWorkspace, emptyWorkspace } from "./fixtures.js";
import { HttpError } from "./errors.js";

const profile = new Schema(
  {
    name: { type: String, required: true },
    company: { type: String, required: true },
    website: { type: String, required: true },
    role: { type: String, required: true },
    offering: { type: String, required: true },
    industries: [String],
    locations: [String],
    employeeRanges: [String],
    titles: [String],
    seniorities: [String],
    keywords: [String],
    tone: String,
    language: String,
    timezone: String,
    meetingMinutes: Number,
  },
  { _id: false },
);
const workspaceSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    version: { type: Number, default: 0 },
    profile: { type: profile, default: null },
    leads: [Schema.Types.Mixed],
    drafts: [Schema.Types.Mixed],
    meetings: [Schema.Types.Mixed],
    activity: [Schema.Types.Mixed],
    googleTokens: { type: String, select: false },
  },
  { timestamps: true, minimize: false },
);
const WorkspaceModel =
  mongoose.models.Workspace || mongoose.model("Workspace", workspaceSchema);
const memory = new Map<string, { value: Workspace; touched: number }>();
const locks = new Map<string, Promise<unknown>>();

export async function connectStore() {
  if (!config.demo) {
    await mongoose.connect(config.mongodb!, {
      serverSelectionTimeoutMS: 10000,
    });
    await WorkspaceModel.init();
  }
}
export async function readWorkspace(userId: string): Promise<Workspace> {
  if (config.demo) {
    const now = Date.now();
    // Bound the demo cache, and expire abandoned anonymous workspaces.
    for (const [id, entry] of memory)
      if (now - entry.touched > 86400000) memory.delete(id);
    if (!memory.has(userId)) {
      if (memory.size >= 500) memory.delete(memory.keys().next().value!);
      memory.set(userId, { value: demoWorkspace(userId), touched: now });
    }
    const entry = memory.get(userId)!;
    entry.touched = now;
    return structuredClone(entry.value);
  }
  let doc = await WorkspaceModel.findOne({ userId })
    .select("+googleTokens")
    .lean();
  if (!doc) {
    try {
      doc = (await WorkspaceModel.create(emptyWorkspace(userId))).toObject();
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !("code" in error) ||
        error.code !== 11000
      )
        throw error;
      doc = await WorkspaceModel.findOne({ userId })
        .select("+googleTokens")
        .lean();
    }
  }
  const raw = JSON.parse(JSON.stringify(doc)) as Workspace;
  return {
    userId: raw.userId,
    version: raw.version,
    profile: raw.profile,
    leads: raw.leads,
    drafts: raw.drafts,
    meetings: raw.meetings,
    activity: raw.activity,
    googleTokens: raw.googleTokens,
  };
}
/** Serialize locally and compare versions in MongoDB to avoid lost updates across instances. */
export async function mutateWorkspace<T>(
  userId: string,
  mutate: (workspace: Workspace) => T,
): Promise<T> {
  const previous = locks.get(userId) || Promise.resolve();
  const work = previous
    .catch(() => {})
    .then(async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const current = await readWorkspace(userId);
        const next = structuredClone(current);
        const result = mutate(next);
        next.version = current.version + 1;
        next.activity = next.activity.slice(0, 100);
        if (
          next.meetings.length > 500 ||
          Buffer.byteLength(JSON.stringify(next)) > 12 * 1024 * 1024
        )
          throw new HttpError(
            409,
            "Your workspace storage limit has been reached. Contact your administrator before adding more records.",
          );
        if (config.demo) {
          memory.set(userId, { value: next, touched: Date.now() });
          return result;
        }
        const {
          userId: _user,
          version: _version,
          googleTokens,
          ...fields
        } = next;
        const saved = await WorkspaceModel.updateOne(
          { userId, version: current.version },
          {
            $set: {
              ...fields,
              version: next.version,
              ...(googleTokens ? { googleTokens } : {}),
            },
            ...(!googleTokens ? { $unset: { googleTokens: 1 } } : {}),
          },
          { runValidators: true },
        );
        if (saved.modifiedCount) return result;
      }
      throw new Error("Workspace changed during this action. Please retry.");
    });
  locks.set(userId, work);
  try {
    return await work;
  } finally {
    if (locks.get(userId) === work) locks.delete(userId);
  }
}
export async function resetDemo(userId: string) {
  if (config.demo)
    memory.set(userId, { value: demoWorkspace(userId), touched: Date.now() });
}

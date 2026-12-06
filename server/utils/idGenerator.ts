import mongoose from 'mongoose';

/**
 * Generates sequential human-readable unique IDs (e.g., STU-2026-0001, STF-1005, CRS-105, PAY-0001).
 */
export async function generateNextId(
  model: mongoose.Model<any>,
  field: string,
  prefix: string,
  startNumber = 1,
  padLength = 4,
  session: mongoose.ClientSession | null = null
): Promise<string> {
  const regex = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d+)$`);
  const query = model.find({ [field]: { $regex: regex } }).select(field);
  if (session) {
    query.session(session);
  }
  const docs = await query.lean();

  let maxNum = startNumber - 1;
  for (const doc of docs) {
    const val = String((doc as Record<string, unknown>)[field] ?? '');
    const match = val.match(regex);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const nextNum = maxNum + 1;
  return `${prefix}${String(nextNum).padStart(padLength, '0')}`;
}

import mongoose from 'mongoose';

/**
 * Runs a database operation inside a MongoDB transaction when supported
 * by the cluster (replica set / Atlas). Falls back gracefully on standalone instances.
 */
export async function withOptionalTransaction<T>(
  work: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err: any) {
    const message = String(err?.message || '');
    const code = err?.code;
    const isStandaloneUnsupported =
      code === 20 ||
      message.includes('Transaction numbers are only allowed on a replica set member') ||
      message.includes('Transactions are not supported');

    if (isStandaloneUnsupported) {
      return await work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

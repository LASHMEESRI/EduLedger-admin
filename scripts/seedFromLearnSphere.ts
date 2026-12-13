import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../server/config/db.ts';
import { seedLearnSphereCourses } from '../server/services/seedLearnSphereService.ts';

async function runSeed() {
  const connected = await connectDB();
  if (!connected) {
    console.error(
      'Could not connect to MongoDB Atlas. Set MONGODB_URI in environment before running seed.'
    );
    process.exit(1);
  }

  const result = await seedLearnSphereCourses();
  console.log(
    `LearnSphere seed complete: ${result.createdCount} created, ${result.updatedCount} merged/updated, ${result.backfilledVideos} backfilled default videos (${result.totalProcessed} total seed entries).`
  );
  await mongoose.disconnect();
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});

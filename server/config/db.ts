import mongoose from 'mongoose';
import { Staff } from '../models/Staff.ts';
import { Course } from '../models/Course.ts';

interface DbConnectionState {
  connected: boolean;
  configured: boolean;
  error: string | null;
  host: string | null;
}

const dbState: DbConnectionState = {
  connected: false,
  configured: Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim()),
  error: null,
  host: null,
};

export function getDbState(): DbConnectionState {
  return {
    ...dbState,
    configured: Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim()),
    connected: mongoose.connection.readyState === 1,
  };
}

/**
 * Seeds ONLY initial Staff trainers and Course catalog if collections are empty.
 * Student collection intentionally remains 100% EMPTY per Phase 1 specification.
 * Staff contact details (phone, email, age) and Course prices remain unpopulated
 * until configured by the administrator via the Admin Portal.
 */
async function seedInitialCatalog(): Promise<void> {
  try {
    const staffCount = await Staff.countDocuments();
    const courseCount = await Course.countDocuments();

    if (staffCount === 0 && courseCount === 0) {
      const initialStaff = await Staff.insertMany([
        {
          staffId: 'STF-1001',
          fullName: 'RAM',
          handlingSubject: 'Digital Marketing',
          employmentStatus: 'Active',
          delete_status: 0,
        },
        {
          staffId: 'STF-1002',
          fullName: 'ZARA',
          handlingSubject: 'Business Analyst',
          employmentStatus: 'Active',
          delete_status: 0,
        },
        {
          staffId: 'STF-1003',
          fullName: 'MADHU',
          handlingSubject: 'MERN Stack Development',
          employmentStatus: 'Active',
          delete_status: 0,
        },
        {
          staffId: 'STF-1004',
          fullName: 'PARVATHI',
          handlingSubject: 'Python Programming',
          employmentStatus: 'Active',
          delete_status: 0,
        },
      ]);

      const staffByName = new Map(
        initialStaff.map((s) => [s.fullName, s._id])
      );

      await Course.insertMany([
        {
          courseId: 'CRS-101',
          courseName: 'Digital Marketing',
          category: 'Non-Technical',
          description:
            'Comprehensive non-technical track covering SEO, performance campaigns, content strategy, and analytics.',
          price: 0,
          trainer: staffByName.get('RAM') ?? null,
          status: 'Upcoming',
          delete_status: 0,
        },
        {
          courseId: 'CRS-102',
          courseName: 'Business Analyst',
          category: 'Non-Technical',
          description:
            'Requirements engineering, stakeholder modeling, SQL fundamentals, and business intelligence reporting.',
          price: 0,
          trainer: staffByName.get('ZARA') ?? null,
          status: 'Upcoming',
          delete_status: 0,
        },
        {
          courseId: 'CRS-103',
          courseName: 'MERN Stack Development',
          category: 'Technical',
          description:
            'Full-stack web engineering with MongoDB, Express.js, React, and Node.js including REST APIs and deployment.',
          price: 0,
          trainer: staffByName.get('MADHU') ?? null,
          status: 'Upcoming',
          delete_status: 0,
        },
        {
          courseId: 'CRS-104',
          courseName: 'Python Programming',
          category: 'Technical',
          description:
            'Core Python programming, data structures, object-oriented design, automation, and backend fundamentals.',
          price: 0,
          trainer: staffByName.get('PARVATHI') ?? null,
          status: 'Upcoming',
          delete_status: 0,
        },
      ]);

      console.log('Initial LBMS Staff and Course catalog initialized (Students collection remains empty).');
    }
  } catch (err) {
    console.error('Failed to initialize default catalog:', err instanceof Error ? err.message : err);
  }
}

let connectPromise: Promise<boolean> | null = null;

function hasDatabaseNameInUri(uri: string): boolean {
  try {
    const normalized = uri
      .replace(/^mongodb\+srv:\/\//i, 'https://')
      .replace(/^mongodb:\/\//i, 'http://');
    const parsed = new URL(normalized);
    return parsed.pathname.length > 1;
  } catch {
    return false;
  }
}

export async function connectDB(): Promise<boolean> {
  if (mongoose.connection.readyState === 1) {
    dbState.connected = true;
    dbState.error = null;
    return true;
  }

  if (connectPromise) {
    return connectPromise;
  }

  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    dbState.configured = false;
    dbState.connected = false;
    dbState.error = 'MONGODB_URI environment variable is not configured.';
    console.warn('MONGODB_URI is not set. Waiting for MongoDB Atlas configuration in environment secrets.');
    return false;
  }

  dbState.configured = true;

  connectPromise = (async () => {
    try {
      mongoose.set('strictQuery', true);

      const options: mongoose.ConnectOptions = {
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 8000,
        family: 4,
      };
      if (!hasDatabaseNameInUri(uri)) {
        options.dbName = process.env.MONGODB_DB_NAME?.trim() || 'lbms_admin';
      }

      const conn = await mongoose.connect(uri, options);

      dbState.connected = true;
      dbState.error = null;
      dbState.host = conn.connection.host;

      console.log(`MongoDB Atlas connected successfully: ${conn.connection.host} (db: ${conn.connection.name})`);

      if (mongoose.connection.listenerCount('disconnected') === 0) {
        mongoose.connection.on('disconnected', () => {
          dbState.connected = false;
          console.warn('MongoDB Atlas connection disconnected.');
        });
      }

      if (mongoose.connection.listenerCount('error') === 0) {
        mongoose.connection.on('error', (error) => {
          dbState.connected = false;
          dbState.error = error instanceof Error ? error.message : 'MongoDB connection error';
          console.warn('MongoDB Atlas connection warning:', dbState.error);
        });
      }

      await seedInitialCatalog();
      return true;
    } catch (error) {
      dbState.connected = false;
      dbState.error = error instanceof Error ? error.message : 'Failed to connect to MongoDB Atlas';
      console.warn('MongoDB Atlas connection pending:', dbState.error);
      return false;
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

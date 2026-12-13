import type { CourseModuleItem } from './index';

export type DoubtWorkflowStatus = 'Pending' | 'In Progress' | 'Answered' | 'Resolved';

export interface StaffCourseStudentRow {
  enrollmentId: string;
  studentObjectId: string;
  studentId: string;
  fullName: string;
  email: string;
  learningMode: 'Online' | 'Offline';
  enrolledAt: string;
  course?: {
    _id: string;
    courseId: string;
    courseName: string;
  };
  progressPercentage: number;
  completedTopicsCount: number;
  totalTopics: number;
  completionStatus: 'Not Started' | 'In Progress' | 'Completed';
  completionDate?: string | null;
  quizStatus: {
    attempted: boolean;
    attempts: number;
    bestScore: number;
    total: number;
    passed: boolean;
  };
  certificate: {
    certificateId: string;
    issuedAt: string;
  } | null;
}

export interface StaffDoubtReply {
  _id: string;
  authorType: 'staff' | 'admin' | 'student';
  authorName: string;
  message: string;
  createdAt: string;
}

export interface StaffDoubtRecord {
  _id: string;
  doubtId: string;
  moduleId: string;
  moduleTitle: string;
  topicId: string;
  topicTitle: string;
  subject: string;
  question: string;
  attachmentUrl: string;
  attachmentName: string;
  status: DoubtWorkflowStatus;
  createdAt: string;
  updatedAt: string;
  course?: {
    _id: string;
    courseId: string;
    courseName: string;
  };
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    email: string;
  } | null;
  replies: StaffDoubtReply[];
}

export interface StaffCourseReview {
  _id: string;
  rating: number;
  headline: string;
  comment: string;
  createdAt: string;
  studentName: string;
}

export interface StaffContentRequestItem {
  _id: string;
  requestId: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  changeSummary: string;
  adminNote: string;
  proposedVideoUrl: string;
  proposedModules: CourseModuleItem[];
  createdAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
}

export interface StaffCourseWorkspaceData {
  _id: string;
  courseId: string;
  courseName: string;
  slug?: string;
  category: string;
  track: string;
  level: string;
  description: string;
  duration: string;
  thumbnail: string;
  videoUrl: string;
  videoId: string;
  embedUrl: string;
  assignedAt: string | null;
  status: string;
  isPublished: boolean;
  moduleCount: number;
  totalTopics: number;
  modules: CourseModuleItem[];
  students: StaffCourseStudentRow[];
  doubts: StaffDoubtRecord[];
  reviews: StaffCourseReview[];
  contentRequests?: StaffContentRequestItem[];
}

export interface StaffDashboardSummary {
  assignedCoursesCount: number;
  enrolledStudentsCount: number;
  uniqueStudentsCount: number;
  totalModulesCount: number;
  totalTopicsCount: number;
  pendingDoubtsCount: number;
  inProgressDoubtsCount: number;
  answeredDoubtsCount: number;
  resolvedDoubtsCount: number;
  openDoubtsCount: number;
  certificatesIssuedCount: number;
}

export interface StaffRecentActivity {
  id: string;
  type: 'enrollment' | 'quiz' | 'certificate' | 'doubt';
  title: string;
  description: string;
  courseId: string;
  courseName: string;
  studentName: string;
  timestamp: string;
}

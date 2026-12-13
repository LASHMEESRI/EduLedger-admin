export interface AdminUser {
  _id: string;
  adminId: string;
  fullName: string;
  email: string;
  role: 'super_admin' | 'admin';
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EmploymentHistoryEntry {
  joinedAt: string | null;
  resignedAt: string | null;
  lastWorkingDate: string | null;
  resignationReason: string;
  restoredAt: string | null;
  status: 'Active' | 'Resigned' | 'Restored';
}

export interface StaffMember {
  _id: string;
  staffId: string;
  fullName: string;
  phone: string;
  age: number | null;
  email: string;
  handlingSubject: string;
  employmentStatus: 'Active' | 'Resigned' | 'On Leave';
  dateOfJoining: string | null;
  resignedAt: string | null;
  lastWorkingDate?: string | null;
  resignationReason?: string;
  employmentHistory?: EmploymentHistoryEntry[];
  accountStatus?: 'None' | 'Pending' | 'Approved' | 'Rejected';
  signupRequestedAt?: string | null;
  approvedAt?: string | null;
  rejectedReason?: string;
  delete_status: 0 | 1;
  assignedCourses?: Array<{
    _id: string;
    courseId: string;
    courseName: string;
    category: 'Non-Technical' | 'Technical';
    status: string;
    reassignmentRequired?: boolean;
  }>;
}

export type CourseCategory = 'Technical' | 'Non-Technical';
export type CourseTrack =
  | 'Coding Classes'
  | 'Spoken English'
  | 'Technology Training'
  | 'Foundation Skills';
export type CourseDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type CourseStatus = 'Upcoming' | 'Ongoing' | 'Completed' | 'Archived';

export interface StudyNoteItem {
  noteId: string;
  title: string;
  content: string;
}

export interface KeyConceptItem {
  conceptId: string;
  title?: string;
  content: string;
}

export interface PracticalExampleItem {
  exampleId: string;
  title: string;
  content: string;
}

export interface QuizQuestionItem {
  questionId: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface TopicResourceItem {
  resourceId: string;
  title: string;
  type: 'PDF' | 'Document' | 'Link';
  url: string;
}

export interface CourseTopicItem {
  topicId: string;
  title: string;
  duration: string;
  summary: string;
  videoUrl?: string;
  order: number;
  studyNotes: StudyNoteItem[];
  keyConcepts: KeyConceptItem[];
  practicalExample?: { label: string; content: string };
  practicalExamples: PracticalExampleItem[];
  resources?: TopicResourceItem[];
}

export interface CourseModuleItem {
  moduleId: string;
  title: string;
  description: string;
  order: number;
  topics: CourseTopicItem[];
}

export interface CourseItem {
  _id: string;
  courseId: string;
  slug?: string;
  courseName: string;
  category: CourseCategory;
  track: string;
  level?: CourseDifficulty;
  difficulty: CourseDifficulty;
  description: string;
  instructorName: string;
  instructorRole: string;
  thumbnail?: string;
  videoUrl?: string;
  videoId?: string;
  isPublished?: boolean;
  quizPassMarks?: number;
  quizTotalQuestions?: number;
  quiz?: QuizQuestionItem[];
  quizCount?: number;
  price: number;
  startDate: string | null;
  endDate: string | null;
  trainer: {
    _id: string;
    staffId: string;
    fullName: string;
    handlingSubject?: string;
    employmentStatus?: string;
    delete_status?: 0 | 1;
    resignedAt?: string | null;
  } | null;
  reassignmentRequired?: boolean;
  needsTrainerReassignment?: boolean;
  duration: string;
  status: CourseStatus;
  previousStatus?: 'Upcoming' | 'Ongoing' | 'Completed';
  modules?: CourseModuleItem[];
  moduleCount?: number;
  topicCount?: number;
  delete_status: 0 | 1;
  enrolledCount?: number;
  completionStats?: {
    total: number;
    completed: number;
    inProgress: number;
    notStarted: number;
  };
  feeSummary?: {
    expectedTotal: number;
    totalCollected: number;
    pendingTotal: number;
  };
}

export interface StudentRecord {
  _id: string;
  studentId: string;
  fullName: string;
  email: string;
  phone: string;
  registrationDate: string;
  enrollmentDate?: string;
  learningMode: 'Online' | 'Offline';
  source: 'Public Website' | 'Admin Portal';
  address?: string;
  notes?: string;
  delete_status: 0 | 1;
  course: CourseItem | null;
  enrollment?: {
    _id: string;
    enrolledAt?: string;
    progressPercentage: number;
    completionStatus: 'Not Started' | 'In Progress' | 'Completed';
    completionDate: string | null;
  } | null;
  paymentSummary?: {
    totalFee: number;
    amountPaid: number;
    balanceAmount: number;
    paymentStatus: 'Paid' | 'Partially Paid' | 'Pending';
  };
  attendanceSummary?: {
    present: number;
    absent: number;
    total: number;
    percentage: number;
  };
}

export interface PaymentRecord {
  _id: string;
  paymentId: string;
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    email?: string;
    phone?: string;
  } | null;
  course: {
    _id: string;
    courseId: string;
    courseName: string;
  } | null;
  totalCourseFee: number;
  amountPaid: number;
  balanceAmount: number;
  paymentDate: string;
  paymentMethod: 'UPI' | 'Card' | 'Net Banking' | 'Cash' | 'Bank Transfer';
  paymentStatus: 'Paid' | 'Partially Paid' | 'Pending';
  transactionReference: string;
  notes: string;
}

export interface DashboardData {
  metrics: {
    totalStudents: number;
    activeStudents: number;
    onlineStudents: number;
    offlineStudents: number;
    totalCourses: number;
    totalStaff: number;
    activeStaff: number;
    resignedStaff: number;
    pendingStaffRequests?: number;
    coursesNeedingReassignment: number;
    totalRevenue: number;
    pendingPayments: number;
  };
  charts: {
    registrationOverview: Array<{ month: string; online: number; offline: number; total: number }>;
    modeDistribution: Array<{ name: string; value: number }>;
    courseDistribution: Array<{ courseId: string; name: string; category: string; students: number }>;
    paymentStatusOverview: Array<{ status: string; count: number }>;
    attendanceOverview: Array<{ date: string; present: number; absent: number }>;
    completionOverview: Array<{ status: string; count: number }>;
  };
  recentRegistrations: Array<{
    _id: string;
    studentId: string;
    fullName: string;
    email: string;
    learningMode: 'Online' | 'Offline';
    registrationDate: string;
    courseName: string;
  }>;
  recentPayments: Array<{
    _id: string;
    paymentId: string;
    studentName: string;
    studentId: string;
    courseName: string;
    amountPaid: number;
    paymentStatus: string;
    paymentMethod: string;
    paymentDate: string;
  }>;
  todayAttendance: {
    date: string;
    studentPresent: number;
    studentAbsent: number;
    staffPresent: number;
    staffAbsent: number;
  };
  upcomingCourses: Array<{
    _id: string;
    courseId: string;
    courseName: string;
    category: string;
    startDate: string | null;
    status: string;
    price: number;
    trainerName: string;
  }>;
}

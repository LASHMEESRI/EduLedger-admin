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

export interface CourseItem {
  _id: string;
  courseId: string;
  courseName: string;
  category: 'Non-Technical' | 'Technical';
  description: string;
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
  status: 'Upcoming' | 'Ongoing' | 'Completed';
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

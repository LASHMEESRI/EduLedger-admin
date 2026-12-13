import { BookOpen, CheckCircle2, Mail, Phone, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { staffApiRequest } from '../context/StaffAuthContext';
import { formatDate, formatDateTime } from '../utils/formatters';

interface StaffProfileData {
  staff: {
    _id: string;
    staffId: string;
    fullName: string;
    email: string;
    phone: string;
    age: number | null;
    handlingSubject: string;
    employmentStatus: string;
    accountStatus: string;
    dateOfJoining: string | null;
    approvedAt: string | null;
    lastLoginAt: string | null;
  };
  stats: {
    assignedCoursesCount: number;
    enrolledStudentsCount: number;
    pendingDoubtsCount: number;
    resolvedDoubtsCount: number;
  };
}

export function StaffProfilePage() {
  const [data, setData] = useState<StaffProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    staffApiRequest<{ success: boolean; data: StaffProfileData }>('/api/staff-portal/profile')
      .then((res) => setData(res.data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Failed to load staff profile.')
      )
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
        Loading your faculty profile...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
        {error || 'Profile unavailable.'}
      </div>
    );
  }

  const { staff, stats } = data;

  return (
    <div className="max-w-4xl space-y-5 text-xs">
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-teal-600 text-white text-xl font-bold shadow-xs">
            {staff.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {staff.fullName}
              </h2>
              <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                · {staff.staffId}
              </span>
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {staff.handlingSubject} · Employment: {staff.employmentStatus} · Portal Access:{' '}
              {staff.accountStatus}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Mail className="h-3.5 w-3.5 text-teal-600" />
              <span>Email Address</span>
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100 break-all">
              {staff.email}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Phone className="h-3.5 w-3.5 text-teal-600" />
              <span>Phone Number</span>
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {staff.phone || 'Not provided'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <BookOpen className="h-3.5 w-3.5 text-teal-600" />
              <span>Specialization</span>
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {staff.handlingSubject}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <UserCircle2 className="h-3.5 w-3.5 text-indigo-600" />
              <span>Date of Joining</span>
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatDate(staff.dateOfJoining)}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Approved On</span>
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatDate(staff.approvedAt)}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-slate-500" />
              <span>Last Login</span>
            </div>
            <div className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {formatDateTime(staff.lastLoginAt)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Assigned Courses</div>
          <div className="mt-1 text-xl font-bold tabular-nums">{stats.assignedCoursesCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Enrolled Students</div>
          <div className="mt-1 text-xl font-bold tabular-nums">{stats.enrolledStudentsCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Pending Doubts</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-amber-600">
            {stats.pendingDoubtsCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-[11px] text-slate-500">Resolved Doubts</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-emerald-600">
            {stats.resolvedDoubtsCount}
          </div>
        </div>
      </div>
    </div>
  );
}

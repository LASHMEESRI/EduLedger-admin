import {
  BookOpen,
  CheckCircle2,
  Clock,
  Mail,
  Phone,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { PaginationMeta, StaffMember } from '../types';
import { formatDateTime } from '../utils/formatters';

interface AvailableCourseOption {
  _id: string;
  courseId: string;
  courseName: string;
  category: string;
  status: string;
  trainerName: string | null;
  trainerId: string | null;
}

interface StaffRequestRecord extends StaffMember {
  assignedCourses?: Array<{
    _id: string;
    courseId: string;
    courseName: string;
    category: 'Non-Technical' | 'Technical';
    track?: string;
    level?: string;
    status: string;
    isPublished?: boolean;
    reassignmentRequired?: boolean;
  }>;
}

function getAccountStatusStyle(status?: StaffMember['accountStatus']): string {
  switch (status) {
    case 'Approved':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Rejected':
      return 'text-red-600 dark:text-red-400';
    case 'Pending':
    default:
      return 'text-amber-600 dark:text-amber-400';
  }
}

export function StaffRequestsPage() {
  const [requests, setRequests] = useState<StaffRequestRecord[]>([]);
  const [availableCourses, setAvailableCourses] = useState<AvailableCourseOption[]>([]);
  const [counts, setCounts] = useState({ Pending: 0, Approved: 0, Rejected: 0, All: 0 });
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [statusTab, setStatusTab] = useState<'Pending' | 'Approved' | 'Rejected' | 'All'>('Pending');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [selectedCourseByStaff, setSelectedCourseByStaff] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<StaffRequestRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status: statusTab,
        page: String(page),
        limit: '20',
      });
      if (search.trim()) params.set('search', search.trim());

      const res = await apiRequest<{
        success: boolean;
        data: StaffRequestRecord[];
        counts: typeof counts;
        availableCourses: AvailableCourseOption[];
        pagination: PaginationMeta;
      }>(`/api/staff/account-requests?${params}`);

      setRequests(res.data || []);
      if (res.counts) setCounts(res.counts);
      if (Array.isArray(res.availableCourses)) setAvailableCourses(res.availableCourses);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff account requests.');
    } finally {
      setLoading(false);
    }
  }, [statusTab, search, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleAcceptApprove = async (staffItem: StaffRequestRecord) => {
    setBusyId(staffItem._id);
    setError(null);
    try {
      const assignCourseId = selectedCourseByStaff[staffItem._id] || '';
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/staff/${staffItem._id}/account-approve`,
        {
          method: 'PATCH',
          body: JSON.stringify(assignCourseId ? { assignCourseId } : {}),
        }
      );
      setSelectedCourseByStaff((prev) => {
        const next = { ...prev };
        delete next[staffItem._id];
        return next;
      });
      setToast({
        type: 'success',
        text: res.message || `${staffItem.fullName} approved for Staff / Faculty login.`,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve staff account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget._id);
    setError(null);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/staff/${rejectTarget._id}/account-reject`,
        {
          method: 'PATCH',
          body: JSON.stringify({ reason: rejectReason }),
        }
      );
      setToast({
        type: 'success',
        text: res.message || `${rejectTarget.fullName} request rejected.`,
      });
      setRejectTarget(null);
      setRejectReason('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject staff account.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Staff Account Activation Requests
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Review staff &amp; faculty account requests, verify their assigned courses, and click Accept to approve login access
          </p>
        </div>

        <Link
          to="/staff-management"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <UserCheck className="h-3.5 w-3.5" />
          <span>Open Staff Directory</span>
        </Link>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Status Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusTab(tab);
              }}
              className={`rounded-md px-3 py-1.5 font-medium tabular-nums cursor-pointer ${
                statusTab === tab
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab} ({counts[tab] ?? 0})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search name, staff ID, email, subject..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
          Loading staff activation requests...
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title={`No ${statusTab === 'All' ? '' : `${statusTab.toLowerCase()} `}staff requests`}
          description="When staff members submit an account activation request on the Staff Signup page, they appear here with their assigned course details."
        />
      ) : (
        <div className="space-y-3.5">
          {requests.map((s) => {
            const assigned = s.assignedCourses || [];
            const isBusy = busyId === s._id;
            const statusText = s.accountStatus || 'Pending';

            return (
              <div
                key={s._id}
                className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {s.staffId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Subject: {s.handlingSubject}</span>
                      <span aria-hidden="true">·</span>
                      <span>Employment: {s.employmentStatus}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${getAccountStatusStyle(s.accountStatus)}`}>
                        {statusText === 'Pending'
                          ? 'Pending Approval'
                          : statusText === 'Approved'
                          ? 'Approved for Login'
                          : 'Rejected'}
                      </span>
                    </div>

                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {s.fullName}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3 text-slate-400" />
                        <span>{s.email || 'No email'}</span>
                      </span>
                      {s.phone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{s.phone}</span>
                        </span>
                      )}
                      {s.signupRequestedAt && (
                        <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                          <Clock className="h-3 w-3" />
                          <span>Requested {formatDateTime(s.signupRequestedAt)}</span>
                        </span>
                      )}
                      {s.accountStatus === 'Approved' && s.approvedAt && (
                        <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                          Approved {formatDateTime(s.approvedAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {(s.accountStatus === 'Pending' || s.accountStatus === 'Rejected') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAcceptApprove(s)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Approving...' : 'Accept & Approve Login'}</span>
                      </button>
                    )}

                    {s.accountStatus === 'Pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(s);
                          setRejectReason(s.rejectedReason || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-800 px-3 py-2 font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    )}

                    {s.accountStatus === 'Approved' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRejectTarget(s);
                          setRejectReason(s.rejectedReason || '');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-800 px-3 py-2 font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Revoke Login Access</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Assigned Courses Visibility + Optional Assignment Before Approval */}
                <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                      <BookOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>
                        Assigned Courses ({assigned.length})
                      </span>
                    </div>
                    {assigned.length > 0 && (
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        Assigned to handle the course(s) below
                      </span>
                    )}
                  </div>

                  {assigned.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {assigned.map((c) => (
                        <div
                          key={c._id}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              <span className="font-mono text-indigo-600 dark:text-indigo-400 mr-1.5">
                                {c.courseId}
                              </span>
                              {c.courseName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {c.category}
                              {c.track ? ` · ${c.track}` : ''} · {c.status} ·{' '}
                              {c.isPublished ? 'Published' : 'Draft'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      No course is currently assigned to this staff member. You can assign a course below while approving, or later in Course Assignments.
                    </p>
                  )}

                  {(s.accountStatus === 'Pending' || s.accountStatus === 'Rejected') &&
                    availableCourses.length > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <label
                          htmlFor={`assign-course-${s._id}`}
                          className="text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          {assigned.length > 0
                            ? 'Assign an additional course on approval (optional):'
                            : 'Assign course on approval (optional):'}
                        </label>
                        <select
                          id={`assign-course-${s._id}`}
                          value={selectedCourseByStaff[s._id] || ''}
                          onChange={(e) =>
                            setSelectedCourseByStaff((prev) => ({
                              ...prev,
                              [s._id]: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] min-w-[240px]"
                        >
                          <option value="">
                            {assigned.length > 0
                              ? 'Keep existing course assignment(s)'
                              : 'Do not assign a course yet'}
                          </option>
                          {availableCourses
                            .filter((c) => c.trainerId !== s._id)
                            .map((c) => (
                              <option key={c._id} value={c._id}>
                                {c.courseId} — {c.courseName} (
                                {c.trainerName ? `Current: ${c.trainerName}` : 'Unassigned'})
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                </div>

                {s.accountStatus === 'Rejected' && s.rejectedReason && (
                  <div className="text-[11px] text-red-600 dark:text-red-400">
                    Rejection Reason: {s.rejectedReason}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={
          rejectTarget?.accountStatus === 'Approved'
            ? 'Revoke Staff Login Access'
            : 'Reject Staff Account Request'
        }
        subtitle={
          rejectTarget
            ? `${rejectTarget.staffId} — ${rejectTarget.fullName} (${rejectTarget.email})`
            : ''
        }
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3 text-xs">
          <label className="block font-medium">Reason (optional)</label>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why the request was rejected or revoked..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId === rejectTarget?._id}
              onClick={handleConfirmReject}
              className="rounded-lg bg-red-600 px-4 py-1.5 font-medium text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
            >
              {busyId === rejectTarget?._id ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  History,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  UserMinus,
  XCircle,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { PaginationMeta, StaffMember } from '../types';
import { formatDate, formatDateInput } from '../utils/formatters';

interface StaffFormState {
  fullName: string;
  phone: string;
  age: string;
  email: string;
  handlingSubject: string;
  employmentStatus: 'Active' | 'On Leave';
  dateOfJoining: string;
}

const emptyForm: StaffFormState = {
  fullName: '',
  phone: '',
  age: '',
  email: '',
  handlingSubject: '',
  employmentStatus: 'Active',
  dateOfJoining: '',
};

export function StaffManagementPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [viewMode, setViewMode] = useState<'active' | 'resigned'>('active');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState<StaffFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [profile, setProfile] = useState<any | null>(null);

  // Resignation modal state
  const [resignTarget, setResignTarget] = useState<StaffMember | null>(null);
  const [resignationDate, setResignationDate] = useState('');
  const [lastWorkingDate, setLastWorkingDate] = useState('');
  const [resignationReason, setResignationReason] = useState('');
  const [resignError, setResignError] = useState<string | null>(null);
  const [resignLoading, setResignLoading] = useState(false);

  // Restore confirmation state
  const [restoreTarget, setRestoreTarget] = useState<StaffMember | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        deleted: viewMode === 'resigned' ? '1' : '0',
        page: String(page),
        limit: '15',
      });
      if (subjectFilter) params.set('subject', subjectFilter);
      if (viewMode === 'active' && statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());

      const [res, reqCountRes] = await Promise.all([
        apiRequest<{
          success: boolean;
          data: StaffMember[];
          subjects?: string[];
          pagination?: PaginationMeta;
        }>(`/api/staff?${params}`),
        apiRequest<{
          success: boolean;
          counts?: { Pending?: number };
        }>('/api/staff/account-requests?status=Pending&limit=1').catch(() => ({
          success: false,
          counts: { Pending: 0 },
        })),
      ]);
      setStaff(res.data);
      setSubjects(res.subjects ?? []);
      setPagination(res.pagination ?? null);
      setPendingRequestsCount(reqCountRes.counts?.Pending ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff.');
    } finally {
      setLoading(false);
    }
  }, [viewMode, subjectFilter, statusFilter, search, page]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      dateOfJoining: new Date().toISOString().slice(0, 10),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (s: StaffMember) => {
    setEditing(s);
    setForm({
      fullName: s.fullName,
      phone: s.phone || '',
      age: s.age !== null && s.age !== undefined ? String(s.age) : '',
      email: s.email || '',
      handlingSubject: s.handlingSubject || '',
      employmentStatus: s.employmentStatus === 'On Leave' ? 'On Leave' : 'Active',
      dateOfJoining: formatDateInput(s.dateOfJoining),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const openProfile = async (s: StaffMember) => {
    try {
      const res = await apiRequest<{ success: boolean; data: any }>(`/api/staff/${s._id}`);
      setProfile(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff profile.');
    }
  };

  const openResignModal = (s: StaffMember) => {
    const today = new Date().toISOString().slice(0, 10);
    setResignTarget(s);
    setResignationDate(today);
    setLastWorkingDate(today);
    setResignationReason('');
    setResignError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.fullName.trim().length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }
    if (!form.handlingSubject.trim()) {
      setFormError('Handling subject is required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        age: form.age ? Number(form.age) : null,
        dateOfJoining: form.dateOfJoining || null,
      };
      if (editing) {
        const res = await apiRequest<{ success: boolean; message?: string }>(
          `/api/staff/${editing._id}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          }
        );
        setToast({ type: 'success', text: res.message || 'Staff profile updated.' });
      } else {
        const res = await apiRequest<{ success: boolean; message?: string }>('/api/staff', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setToast({ type: 'success', text: res.message || 'Staff member added.' });
      }
      setFormOpen(false);
      await fetchStaff();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save staff member.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmResign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resignTarget || resignLoading) return;
    setResignError(null);

    if (!resignationDate) {
      setResignError('Resignation date is required.');
      return;
    }
    if (!lastWorkingDate) {
      setResignError('Last working date is required.');
      return;
    }

    setResignLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/staff/${resignTarget._id}/resign`,
        {
          method: 'POST',
          body: JSON.stringify({
            resignationDate,
            lastWorkingDate,
            resignationReason,
          }),
        }
      );
      setResignTarget(null);
      setToast({
        type: 'success',
        text: res.message || `${resignTarget.fullName} marked as Resigned and archived.`,
      });
      await fetchStaff();
    } catch (err) {
      setResignError(err instanceof Error ? err.message : 'Failed to process resignation.');
    } finally {
      setResignLoading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTarget || restoreLoading) return;
    setRestoreLoading(true);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/staff/${restoreTarget._id}/restore`,
        { method: 'POST' }
      );
      setRestoreTarget(null);
      setToast({
        type: 'success',
        text: res.message || `${restoreTarget.fullName} restored to Active Staff.`,
      });
      await fetchStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore employee.');
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleAccountApproval = async (
    s: StaffMember,
    action: 'approve' | 'reject'
  ) => {
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>(
        `/api/staff/${s._id}/account-${action}`,
        { method: 'PATCH', body: JSON.stringify({}) }
      );
      setToast({
        type: 'success',
        text:
          res.message ||
          `${s.fullName} portal access ${action === 'approve' ? 'approved' : 'rejected'}.`,
      });
      await fetchStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update staff portal access.');
    }
  };

  const activeColumns: Column<StaffMember>[] = [
    {
      key: 'staffId',
      header: 'Staff ID',
      sortValue: (s) => s.staffId,
      render: (s) => <span className="font-mono font-medium">{s.staffId}</span>,
    },
    {
      key: 'fullName',
      header: 'Name',
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{s.fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {s.email || 'Email pending'} · {s.phone || 'Phone pending'}
          </div>
        </div>
      ),
    },
    {
      key: 'handlingSubject',
      header: 'Handling Subject',
      sortValue: (s) => s.handlingSubject,
      render: (s) => <span>{s.handlingSubject}</span>,
    },
    {
      key: 'assignedCourses',
      header: 'Assigned Courses',
      render: (s) =>
        s.assignedCourses && s.assignedCourses.length > 0 ? (
          <span>{s.assignedCourses.map((c) => c.courseName).join(', ')}</span>
        ) : (
          <span className="text-slate-400">None</span>
        ),
    },
    {
      key: 'dateOfJoining',
      header: 'Joining Date',
      sortValue: (s) => s.dateOfJoining || '',
      render: (s) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
          {formatDate(s.dateOfJoining)}
        </span>
      ),
    },
    {
      key: 'employmentStatus',
      header: 'Status',
      sortValue: (s) => s.employmentStatus,
      render: (s) => (
        <div className="space-y-0.5">
          <StatusText status={s.employmentStatus} />
          {s.accountStatus && s.accountStatus !== 'None' && (
            <div
              className={`text-[11px] font-medium ${
                s.accountStatus === 'Approved'
                  ? 'text-teal-600 dark:text-teal-400'
                  : s.accountStatus === 'Pending'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              Portal: {s.accountStatus}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {(s.accountStatus === 'Pending' || s.accountStatus === 'Rejected') && (
            <button
              type="button"
              onClick={() => handleAccountApproval(s, 'approve')}
              title="Approve Staff Portal Access"
              className="rounded-md p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
            </button>
          )}
          {(s.accountStatus === 'Pending' || s.accountStatus === 'Approved') && (
            <button
              type="button"
              onClick={() => handleAccountApproval(s, 'reject')}
              title="Reject / Revoke Staff Portal Access"
              className="rounded-md p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => openProfile(s)}
            title="View staff profile"
            className="rounded-md p-1.5 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(s)}
            title="Edit staff details"
            className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => openResignModal(s)}
            title="Mark Employee as Resigned"
            className="rounded-md p-1.5 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <UserMinus className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const resignedColumns: Column<StaffMember>[] = [
    {
      key: 'staffId',
      header: 'Staff ID',
      sortValue: (s) => s.staffId,
      render: (s) => <span className="font-mono font-medium">{s.staffId}</span>,
    },
    {
      key: 'fullName',
      header: 'Employee Name',
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{s.fullName}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {s.email || 'Email N/A'} · {s.phone || 'Phone N/A'}
          </div>
        </div>
      ),
    },
    {
      key: 'handlingSubject',
      header: 'Previous Subject',
      sortValue: (s) => s.handlingSubject,
      render: (s) => <span>{s.handlingSubject}</span>,
    },
    {
      key: 'dateOfJoining',
      header: 'Joining Date',
      sortValue: (s) => s.dateOfJoining || '',
      render: (s) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
          {formatDate(s.dateOfJoining)}
        </span>
      ),
    },
    {
      key: 'resignedAt',
      header: 'Resignation Date',
      sortValue: (s) => s.resignedAt || '',
      render: (s) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
          {formatDate(s.resignedAt)}
        </span>
      ),
    },
    {
      key: 'lastWorkingDate',
      header: 'Last Working Date',
      sortValue: (s) => s.lastWorkingDate || '',
      render: (s) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
          {formatDate(s.lastWorkingDate || s.resignedAt)}
        </span>
      ),
    },
    {
      key: 'employmentStatus',
      header: 'Status',
      render: () => <StatusText status="Resigned" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openProfile(s)}
            title="View History"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
          >
            <History className="h-3.5 w-3.5" />
            <span>View History</span>
          </button>
          <button
            type="button"
            onClick={() => setRestoreTarget(s)}
            title="Restore Employee"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Staff Lifecycle Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage active trainers, archive resignations with complete employment history, and restore returning staff
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Staff Member</span>
        </button>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {pendingRequestsCount > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{pendingRequestsCount}</strong> staff account activation{' '}
              {pendingRequestsCount === 1 ? 'request is' : 'requests are'} waiting for approval.
            </span>
          </div>
          <Link
            to="/staff-requests"
            className="rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-slate-800"
          >
            Review Staff Requests →
          </Link>
        </div>
      )}

      {/* Segmented View Toggle + Filters + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewMode('active');
                setPage(1);
                setSubjectFilter('');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'active'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Active Staff
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('resigned');
                setPage(1);
                setStatusFilter('');
                setSubjectFilter('');
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'resigned'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Resigned Staff
            </button>
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => {
              setPage(1);
              setSubjectFilter(e.target.value);
            }}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          {viewMode === 'active' && (
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
            </select>
          )}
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
            placeholder="Search name, ID, email, subject..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <DataTable
        data={staff}
        columns={viewMode === 'resigned' ? resignedColumns : activeColumns}
        rowKey={(s) => s._id}
        loading={loading}
        onRowClick={openProfile}
        emptyState={
          <EmptyState
            icon={UserCheck}
            title={
              viewMode === 'resigned'
                ? 'No resigned staff records'
                : 'No active staff members found'
            }
            description={
              viewMode === 'resigned'
                ? 'Employees marked as resigned are archived here permanently with full employment and attendance history.'
                : 'Add a staff member or adjust your search and filter settings.'
            }
          />
        }
      />

      <Pagination pagination={pagination} onPageChange={setPage} />

      {/* Add/Edit Staff Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Staff — ${editing.staffId}` : 'Add Staff Member'}
        subtitle="Enter verified trainer contact information and subject assignment."
      >
        {formError && (
          <div className="mb-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {formError}
          </div>
        )}
        <form onSubmit={handleSave} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Handling Subject *
              </label>
              <input
                type="text"
                value={form.handlingSubject}
                onChange={(e) => setForm({ ...form, handlingSubject: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email ID
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="trainer@institution.edu"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Age
              </label>
              <input
                type="number"
                min="18"
                max="100"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date of Joining
              </label>
              <input
                type="date"
                value={form.dateOfJoining}
                onChange={(e) => setForm({ ...form, dateOfJoining: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Employment Status
              </label>
              <select
                value={form.employmentStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    employmentStatus: e.target.value as 'Active' | 'On Leave',
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Staff'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Mark Employee as Resigned Modal */}
      <Modal
        open={Boolean(resignTarget)}
        onClose={() => setResignTarget(null)}
        title="Mark Employee as Resigned"
        subtitle={
          resignTarget
            ? `${resignTarget.staffId} — ${resignTarget.fullName} (${resignTarget.handlingSubject})`
            : ''
        }
        maxWidthClass="max-w-lg"
      >
        {resignTarget && (
          <form onSubmit={handleConfirmResign} className="space-y-4 text-xs">
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                This employee record will be <strong>archived (Resigned)</strong> and will{' '}
                <strong>never be permanently deleted</strong>. All historical attendance logs,
                course records, and employment history remain intact.
              </div>
            </div>

            {resignTarget.assignedCourses && resignTarget.assignedCourses.length > 0 && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Active Courses Requiring Reassignment ({resignTarget.assignedCourses.length})
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  {resignTarget.assignedCourses.map((c) => c.courseName).join(', ')} will remain
                  linked historically and be flagged for trainer reassignment.
                </p>
              </div>
            )}

            {resignError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-red-700 dark:text-red-300">
                {resignError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Resignation Date *
                </label>
                <input
                  type="date"
                  value={resignationDate}
                  onChange={(e) => setResignationDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Last Working Date *
                </label>
                <input
                  type="date"
                  value={lastWorkingDate}
                  onChange={(e) => setLastWorkingDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reason for Leaving (Optional)
              </label>
              <textarea
                rows={2}
                value={resignationReason}
                onChange={(e) => setResignationReason(e.target.value)}
                placeholder="e.g., Career transition, relocation, personal reasons..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResignTarget(null)}
                disabled={resignLoading}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resignLoading}
                className="rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {resignLoading ? 'Archiving...' : 'Confirm Resignation'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Staff Profile & Employment History Modal */}
      <Modal
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile ? `${profile.staffId} — ${profile.fullName}` : ''}
        subtitle={profile ? `${profile.handlingSubject} · ${profile.employmentStatus}` : ''}
        maxWidthClass="max-w-2xl"
      >
        {profile && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-slate-500">Email</div>
                <div className="mt-0.5 font-medium break-all">{profile.email || 'Not entered'}</div>
              </div>
              <div>
                <div className="text-slate-500">Phone</div>
                <div className="mt-0.5 font-medium tabular-nums">
                  {profile.phone || 'Not entered'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Age</div>
                <div className="mt-0.5 font-medium tabular-nums">
                  {profile.age ?? 'Not entered'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Date of Joining</div>
                <div className="mt-0.5 font-mono">{formatDate(profile.dateOfJoining)}</div>
              </div>
              <div>
                <div className="text-slate-500">Attendance Rate</div>
                <div className="mt-0.5 font-semibold tabular-nums">
                  {profile.attendanceStats?.attendancePercentage ?? 0}% (
                  {profile.attendanceStats?.presentDays ?? 0}/
                  {profile.attendanceStats?.totalDays ?? 0} days)
                </div>
              </div>
              <div>
                <div className="text-slate-500">Employment Status</div>
                <div className="mt-0.5">
                  <StatusText status={profile.employmentStatus} />
                </div>
              </div>
            </div>

            {profile.employmentStatus === 'Resigned' && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/20 p-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="text-slate-500">Resignation Date</div>
                  <div className="mt-0.5 font-mono font-medium">
                    {formatDate(profile.resignedAt)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Last Working Date</div>
                  <div className="mt-0.5 font-mono font-medium">
                    {formatDate(profile.lastWorkingDate || profile.resignedAt)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Reason for Leaving</div>
                  <div className="mt-0.5 font-medium">
                    {profile.resignationReason || 'Not specified'}
                  </div>
                </div>
              </div>
            )}

            <div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Employment &amp; Resignation History
              </h4>
              {!profile.employmentHistory || profile.employmentHistory.length === 0 ? (
                <p className="text-slate-500">
                  Joined on {formatDate(profile.dateOfJoining)}. No resignation events recorded.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {profile.employmentHistory.map((entry: any, idx: number) => (
                    <div key={idx} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {entry.status === 'Resigned'
                            ? `Resigned ${formatDate(entry.resignedAt)} (LWD: ${formatDate(entry.lastWorkingDate)})`
                            : entry.status === 'Restored'
                            ? `Restored to Active Staff on ${formatDate(entry.restoredAt)}`
                            : `Joined ${formatDate(entry.joinedAt)}`}
                        </div>
                        {entry.resignationReason && entry.status === 'Resigned' && (
                          <div className="text-slate-500">Reason: {entry.resignationReason}</div>
                        )}
                      </div>
                      <StatusText status={entry.status === 'Restored' ? 'Active' : entry.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Assigned &amp; Historical Courses ({profile.assignedCourses?.length || 0})
              </h4>
              {!profile.assignedCourses || profile.assignedCourses.length === 0 ? (
                <p className="text-slate-500">No courses assigned.</p>
              ) : (
                <div className="space-y-1.5">
                  {profile.assignedCourses.map((c: any) => (
                    <div
                      key={c._id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2"
                    >
                      <div>
                        <span className="font-mono text-slate-500 mr-2">{c.courseId}</span>
                        <span className="font-medium">{c.courseName}</span>
                        {c.reassignmentRequired && (
                          <span className="ml-2 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                            (Reassignment Required)
                          </span>
                        )}
                      </div>
                      <StatusText status={c.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                Recent Attendance Log ({profile.attendanceHistory?.length || 0})
              </h4>
              {!profile.attendanceHistory || profile.attendanceHistory.length === 0 ? (
                <p className="text-slate-500">No attendance logs recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg max-h-36 overflow-y-auto">
                  {profile.attendanceHistory.slice(0, 12).map((a: any) => (
                    <div key={a._id} className="px-3 py-2 flex items-center justify-between">
                      <span className="font-mono">{a.date}</span>
                      <StatusText status={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={handleConfirmRestore}
        loading={restoreLoading}
        tone="primary"
        title="Restore Employee?"
        message={`Restore ${restoreTarget?.fullName} back to Active Staff (delete_status = 0)? Their original joining date, resignation history, attendance logs, and historical course records will remain preserved, and they can be assigned to courses again.`}
        confirmLabel="Restore Employee"
      />
    </div>
  );
}

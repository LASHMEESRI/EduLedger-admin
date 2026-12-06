import {
  CreditCard,
  Edit3,
  History,
  IndianRupee,
  Plus,
  Search,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { KpiCard } from '../components/ui/KpiCard';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { StatusText } from '../components/ui/StatusBadge';
import { Toast, type ToastMessage } from '../components/ui/Toast';
import { apiRequest } from '../services/api';
import type { PaginationMeta, PaymentRecord } from '../types';
import { formatDate, formatDateInput, formatINR } from '../utils/formatters';

interface CourseFeeRow {
  _id: string;
  courseId: string;
  courseName: string;
  category: string;
  price: number;
  trainerName: string;
  enrolledCount: number;
  totalExpected: number;
  totalCollected: number;
  totalPending: number;
}

interface StudentLedgerRow {
  enrollmentId: string;
  student: {
    _id: string;
    studentId: string;
    fullName: string;
    email: string;
    phone: string;
    learningMode: string;
  };
  course: {
    _id: string;
    courseId: string;
    courseName: string;
    price: number;
  };
  totalCourseFee: number;
  totalPaid: number;
  balanceAmount: number;
  paymentStatus: 'Paid' | 'Partially Paid' | 'Pending';
}

export function FeeStructurePage() {
  const [courseStructures, setCourseStructures] = useState<CourseFeeRow[]>([]);
  const [studentLedgers, setStudentLedgers] = useState<StudentLedgerRow[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<PaymentRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [tab, setTab] = useState<'structures' | 'ledgers' | 'history'>('structures');

  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerStatus, setLedgerStatus] = useState('');
  const [ledgerPage, setLedgerPage] = useState(1);

  // Edit course fee modal
  const [feeEditCourse, setFeeEditCourse] = useState<CourseFeeRow | null>(null);
  const [newFee, setNewFee] = useState('0');
  const [syncEnrollments, setSyncEnrollments] = useState(true);
  const [savingFee, setSavingFee] = useState(false);

  // Record payment modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedLedger, setSelectedLedger] = useState<StudentLedgerRow | null>(null);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'Net Banking' | 'Cash' | 'Bank Transfer'>('UPI');
  const [paymentDate, setPaymentDate] = useState(formatDateInput(new Date()));
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');
  const [recordingPay, setRecordingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const loadFees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(ledgerPage),
        limit: '15',
      });
      if (ledgerSearch.trim()) params.set('search', ledgerSearch.trim());
      if (ledgerStatus) params.set('status', ledgerStatus);

      const res = await apiRequest<{
        success: boolean;
        data: {
          courseStructures: CourseFeeRow[];
          studentLedgers: StudentLedgerRow[];
          paymentHistory: PaymentRecord[];
          pagination?: PaginationMeta;
        };
      }>(`/api/fees/overview?${params}`);
      setCourseStructures(res.data.courseStructures);
      setStudentLedgers(res.data.studentLedgers);
      setPaymentHistory(res.data.paymentHistory);
      setPagination(res.data.pagination ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fee structures.');
    } finally {
      setLoading(false);
    }
  }, [ledgerPage, ledgerSearch, ledgerStatus]);

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const handleSaveCourseFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeEditCourse) return;
    setSavingFee(true);
    try {
      await apiRequest(`/api/courses/${feeEditCourse._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          price: Number(newFee),
          syncEnrollments,
        }),
      });
      setToast({
        type: 'success',
        text: `Fee structure updated for ${feeEditCourse.courseName}.`,
      });
      setFeeEditCourse(null);
      await loadFees();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update course fee.');
    } finally {
      setSavingFee(false);
    }
  };

  const openPaymentModal = (ledger?: StudentLedgerRow) => {
    setPayError(null);
    const target = ledger ?? studentLedgers[0] ?? null;
    setSelectedLedger(target);
    setAmountPaid(target ? String(target.balanceAmount || target.totalCourseFee || '') : '');
    setTransactionReference('');
    setNotes('');
    setPaymentDate(formatDateInput(new Date()));
    setPayModalOpen(true);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLedger) return;
    setPayError(null);
    setRecordingPay(true);
    try {
      const res = await apiRequest<{ success: boolean; message?: string }>('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selectedLedger.student._id,
          courseId: selectedLedger.course._id,
          amountPaid: Number(amountPaid),
          paymentMethod,
          paymentDate,
          transactionReference,
          notes,
        }),
      });
      setToast({
        type: 'success',
        text: res.message || 'Payment recorded successfully.',
      });
      setPayModalOpen(false);
      await loadFees();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Failed to record payment.');
    } finally {
      setRecordingPay(false);
    }
  };

  const totalExpected = courseStructures.reduce((s, c) => s + c.totalExpected, 0);
  const totalCollected = courseStructures.reduce((s, c) => s + c.totalCollected, 0);
  const totalPending = courseStructures.reduce((s, c) => s + c.totalPending, 0);

  const courseColumns: Column<CourseFeeRow>[] = [
    {
      key: 'courseId',
      header: 'Course ID',
      sortValue: (c) => c.courseId,
      render: (c) => <span className="font-mono font-medium">{c.courseId}</span>,
    },
    {
      key: 'courseName',
      header: 'Course',
      sortValue: (c) => c.courseName,
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">{c.courseName}</div>
          <div className="text-[11px] text-slate-500">
            {c.category} · Trainer: {c.trainerName}
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Configured Fee',
      align: 'right',
      sortValue: (c) => c.price,
      render: (c) => <span className="font-semibold tabular-nums">{formatINR(c.price)}</span>,
    },
    {
      key: 'enrolledCount',
      header: 'Students',
      align: 'right',
      sortValue: (c) => c.enrolledCount,
      render: (c) => <span className="tabular-nums">{c.enrolledCount}</span>,
    },
    {
      key: 'totalCollected',
      header: 'Collected',
      align: 'right',
      sortValue: (c) => c.totalCollected,
      render: (c) => (
        <span className="tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
          {formatINR(c.totalCollected)}
        </span>
      ),
    },
    {
      key: 'totalPending',
      header: 'Pending',
      align: 'right',
      sortValue: (c) => c.totalPending,
      render: (c) => (
        <span className="tabular-nums text-amber-600 dark:text-amber-400 font-medium">
          {formatINR(c.totalPending)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Configure',
      align: 'right',
      render: (c) => (
        <button
          type="button"
          onClick={() => {
            setFeeEditCourse(c);
            setNewFee(String(c.price));
            setSyncEnrollments(true);
          }}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Update Fee</span>
        </button>
      ),
    },
  ];

  const ledgerColumns: Column<StudentLedgerRow>[] = [
    {
      key: 'studentId',
      header: 'Student ID',
      sortValue: (l) => l.student?.studentId || '',
      render: (l) => <span className="font-mono font-medium">{l.student?.studentId}</span>,
    },
    {
      key: 'studentName',
      header: 'Student',
      sortValue: (l) => l.student?.fullName || '',
      render: (l) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {l.student?.fullName}
          </div>
          <div className="text-[11px] text-slate-500">{l.course?.courseName}</div>
        </div>
      ),
    },
    {
      key: 'totalCourseFee',
      header: 'Total Fee',
      align: 'right',
      sortValue: (l) => l.totalCourseFee,
      render: (l) => <span className="tabular-nums">{formatINR(l.totalCourseFee)}</span>,
    },
    {
      key: 'totalPaid',
      header: 'Amount Paid',
      align: 'right',
      sortValue: (l) => l.totalPaid,
      render: (l) => (
        <span className="tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
          {formatINR(l.totalPaid)}
        </span>
      ),
    },
    {
      key: 'balanceAmount',
      header: 'Balance',
      align: 'right',
      sortValue: (l) => l.balanceAmount,
      render: (l) => (
        <span className="tabular-nums text-amber-600 dark:text-amber-400 font-medium">
          {formatINR(l.balanceAmount)}
        </span>
      ),
    },
    {
      key: 'paymentStatus',
      header: 'Status',
      sortValue: (l) => l.paymentStatus,
      render: (l) => <StatusText status={l.paymentStatus} />,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      render: (l) => (
        <button
          type="button"
          onClick={() => openPaymentModal(l)}
          disabled={l.totalCourseFee > 0 && l.balanceAmount === 0}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-40 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Payment</span>
        </button>
      ),
    },
  ];

  const historyColumns: Column<PaymentRecord>[] = [
    {
      key: 'paymentId',
      header: 'Payment ID',
      sortValue: (p) => p.paymentId,
      render: (p) => <span className="font-mono font-medium">{p.paymentId}</span>,
    },
    {
      key: 'student',
      header: 'Student',
      render: (p) => (
        <div>
          <div className="font-medium">{p.student?.fullName}</div>
          <div className="text-[11px] font-mono text-slate-500">{p.student?.studentId}</div>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course',
      render: (p) => <span>{p.course?.courseName}</span>,
    },
    {
      key: 'amountPaid',
      header: 'Paid',
      align: 'right',
      sortValue: (p) => p.amountPaid,
      render: (p) => (
        <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
          {formatINR(p.amountPaid)}
        </span>
      ),
    },
    {
      key: 'balanceAmount',
      header: 'Balance After',
      align: 'right',
      render: (p) => <span className="tabular-nums">{formatINR(p.balanceAmount)}</span>,
    },
    {
      key: 'paymentMethod',
      header: 'Method & Ref',
      render: (p) => (
        <div>
          <div>{p.paymentMethod}</div>
          {p.transactionReference && (
            <div className="text-[11px] font-mono text-slate-500">
              {p.transactionReference}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'paymentDate',
      header: 'Date',
      sortValue: (p) => p.paymentDate,
      render: (p) => <span className="font-mono text-[11px]">{formatDate(p.paymentDate)}</span>,
    },
    {
      key: 'paymentStatus',
      header: 'Status',
      render: (p) => <StatusText status={p.paymentStatus} />,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Fee Structure & Payments
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure course fees in INR, track balances automatically, and preserve immutable payment history
          </p>
        </div>
        {studentLedgers.length > 0 && (
          <button
            type="button"
            onClick={() => openPaymentModal()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Record Payment</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Total Enrolled Fee Value"
          value={formatINR(totalExpected)}
          icon={IndianRupee}
        />
        <KpiCard
          label="Total Collected"
          value={formatINR(totalCollected)}
          icon={CreditCard}
          tone="success"
        />
        <KpiCard
          label="Total Pending"
          value={formatINR(totalPending)}
          icon={History}
          tone={totalPending > 0 ? 'warning' : 'default'}
        />
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />

      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-0.5">
        {(
          [
            { id: 'structures', label: 'Course Fee Structures' },
            { id: 'ledgers', label: 'Student Fee Ledgers' },
            { id: 'history', label: 'Payment History' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'structures' && (
        <DataTable
          data={courseStructures}
          columns={courseColumns}
          rowKey={(c) => c._id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={IndianRupee}
              title="No courses available"
              description="Create courses first to configure their INR fee structures."
            />
          }
        />
      )}

      {tab === 'ledgers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <select
              value={ledgerStatus}
              onChange={(e) => {
                setLedgerPage(1);
                setLedgerStatus(e.target.value);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            >
              <option value="">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Pending">Pending</option>
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => {
                  setLedgerPage(1);
                  setLedgerSearch(e.target.value);
                }}
                placeholder="Search student or course..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <DataTable
            data={studentLedgers}
            columns={ledgerColumns}
            rowKey={(l) => l.enrollmentId}
            loading={loading}
            emptyState={
              <EmptyState
                icon={CreditCard}
                title="No student fee ledgers yet"
                description="Fee ledgers appear automatically when students enroll in courses."
              />
            }
          />
          <Pagination pagination={pagination} onPageChange={setLedgerPage} />
        </div>
      )}

      {tab === 'history' && (
        <DataTable
          data={paymentHistory}
          columns={historyColumns}
          rowKey={(p) => p._id}
          loading={loading}
          emptyState={
            <EmptyState
              icon={History}
              title="No payment transactions yet"
              description="Recorded payments are stored chronologically and never overwritten."
            />
          }
        />
      )}

      {/* Update Course Fee Modal */}
      <Modal
        open={Boolean(feeEditCourse)}
        onClose={() => setFeeEditCourse(null)}
        title={feeEditCourse ? `Configure Fee — ${feeEditCourse.courseName}` : ''}
        subtitle="Set the official Indian Rupee (₹) tuition fee for this course."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveCourseFee} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium mb-1">Course Fee (₹ INR) *</label>
            <input
              type="number"
              min="0"
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 tabular-nums"
              required
            />
          </div>
          <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={syncEnrollments}
              onChange={(e) => setSyncEnrollments(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Update total fee on active student enrollments for this course</span>
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFeeEditCourse(null)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingFee}
              className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {savingFee ? 'Updating...' : 'Save Fee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Record Fee Payment"
        subtitle="Balance is automatically computed from cumulative payments."
      >
        {payError && (
          <div className="mb-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {payError}
          </div>
        )}
        <form onSubmit={handleRecordPayment} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-medium mb-1">Student & Course *</label>
            <select
              value={selectedLedger?.enrollmentId || ''}
              onChange={(e) => {
                const found = studentLedgers.find((l) => l.enrollmentId === e.target.value) || null;
                setSelectedLedger(found);
                setAmountPaid(found ? String(found.balanceAmount || '') : '');
              }}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            >
              {studentLedgers.map((l) => (
                <option key={l.enrollmentId} value={l.enrollmentId}>
                  {l.student?.studentId} — {l.student?.fullName} ({l.course?.courseName}) | Bal:{' '}
                  {formatINR(l.balanceAmount)}
                </option>
              ))}
            </select>
          </div>

          {selectedLedger && (
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <div>
                <div className="text-slate-500">Total Fee</div>
                <div className="font-semibold tabular-nums">
                  {formatINR(selectedLedger.totalCourseFee)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Paid So Far</div>
                <div className="font-semibold tabular-nums text-emerald-600">
                  {formatINR(selectedLedger.totalPaid)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Current Balance</div>
                <div className="font-semibold tabular-nums text-amber-600">
                  {formatINR(selectedLedger.balanceAmount)}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Amount Paying Now (₹ INR) *</label>
              <input
                type="number"
                min="1"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Payment Method *</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="Net Banking">Net Banking</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Payment Date *</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Transaction Reference</label>
              <input
                type="text"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                placeholder="UTR / Receipt / Txn ID"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayModalOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={recordingPay}
              className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {recordingPay ? 'Recording...' : 'Save Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

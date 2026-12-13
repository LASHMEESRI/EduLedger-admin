import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../../services/api';
import type { CourseItem, StudentRecord } from '../../types';
import { formatDateInput, formatINR } from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { StatusText } from '../ui/StatusBadge';

interface StudentFormModalProps {
  open: boolean;
  onClose: () => void;
  courses: CourseItem[];
  editingStudent?: StudentRecord | null;
  onSuccess: (message: string) => void;
}

const PAYMENT_METHODS = ['UPI', 'Card', 'Net Banking', 'Cash', 'Bank Transfer'] as const;

export function StudentFormModal({
  open,
  onClose,
  courses,
  editingStudent = null,
  onSuccess,
}: StudentFormModalProps) {
  const isEdit = Boolean(editingStudent);

  const [studentIdPreview, setStudentIdPreview] = useState('STU-...');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [registrationDate, setRegistrationDate] = useState('');
  const [enrollmentDate, setEnrollmentDate] = useState('');
  const [learningMode, setLearningMode] = useState<'Online' | 'Offline'>('Online');
  const [courseId, setCourseId] = useState('');
  const [initialPaymentAmount, setInitialPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<(typeof PAYMENT_METHODS)[number]>('UPI');
  const [transactionReference, setTransactionReference] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const submitGuardRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    submitGuardRef.current = false;

    if (editingStudent) {
      setStudentIdPreview(editingStudent.studentId);
      setFullName(editingStudent.fullName);
      setEmail(editingStudent.email);
      setPhone(editingStudent.phone);
      setAddress(editingStudent.address || '');
      setRegistrationDate(formatDateInput(editingStudent.registrationDate));
      setEnrollmentDate(
        formatDateInput(
          editingStudent.enrollmentDate ||
            editingStudent.enrollment?.enrolledAt ||
            editingStudent.registrationDate
        )
      );
      setLearningMode(editingStudent.learningMode);
      setCourseId(editingStudent.course?._id || '');
      setNotes(editingStudent.notes || '');
      setInitialPaymentAmount('');
      setTransactionReference('');
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setStudentIdPreview('Generating...');
      setFullName('');
      setEmail('');
      setPhone('');
      setAddress('');
      setRegistrationDate(today);
      setEnrollmentDate(today);
      setLearningMode('Online');
      setCourseId(courses[0]?._id || '');
      setInitialPaymentAmount('');
      setPaymentMethod('UPI');
      setTransactionReference('');
      setNotes('');

      apiRequest<{ success: boolean; data: { studentId: string } }>('/api/students/next-id')
        .then((res) => setStudentIdPreview(res.data.studentId))
        .catch(() => setStudentIdPreview('Auto-generated'));
    }
  }, [open, editingStudent, courses]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c._id === courseId) || editingStudent?.course || null,
    [courses, courseId, editingStudent]
  );

  const totalCourseFee = Number(selectedCourse?.price ?? 0);
  const parsedInitialAmount = initialPaymentAmount.trim() === '' ? 0 : Number(initialPaymentAmount);
  const validInitialAmount =
    !Number.isNaN(parsedInitialAmount) && parsedInitialAmount > 0 ? parsedInitialAmount : 0;
  const remainingBalance = Math.max(0, totalCourseFee - validInitialAmount);

  const livePaymentStatus: 'Paid' | 'Partially Paid' | 'Pending' = useMemo(() => {
    if (totalCourseFee > 0 && remainingBalance === 0 && validInitialAmount > 0) return 'Paid';
    if (validInitialAmount > 0 && remainingBalance > 0) return 'Partially Paid';
    if (totalCourseFee === 0 && validInitialAmount > 0) return 'Paid';
    return 'Pending';
  }, [totalCourseFee, remainingBalance, validInitialAmount]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitGuardRef.current || submitting) return;
    setFormError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (trimmedPhone.replace(/[^\d+]/g, '').length < 7) {
      setFormError('Please enter a valid phone number (at least 7 digits).');
      return;
    }
    if (!isEdit && !courseId) {
      setFormError('Please select a course.');
      return;
    }
    if (!registrationDate || !enrollmentDate) {
      setFormError('Registration date and enrollment date are required.');
      return;
    }

    if (!isEdit && initialPaymentAmount.trim() !== '') {
      if (Number.isNaN(parsedInitialAmount) || parsedInitialAmount < 0) {
        setFormError('Initial payment amount must be zero or greater.');
        return;
      }
      if (totalCourseFee > 0 && parsedInitialAmount > totalCourseFee) {
        setFormError(
          `Initial payment (${formatINR(parsedInitialAmount)}) cannot exceed total course fee (${formatINR(totalCourseFee)}).`
        );
        return;
      }
    }

    submitGuardRef.current = true;
    setSubmitting(true);

    try {
      if (isEdit && editingStudent) {
        const res = await apiRequest<{ success: boolean; message?: string }>(
          `/api/students/${editingStudent._id}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              fullName: trimmedName,
              email: trimmedEmail,
              phone: trimmedPhone,
              address,
              registrationDate,
              enrollmentDate,
              learningMode,
              notes,
            }),
          }
        );
        onClose();
        onSuccess(res.message || `${trimmedName}'s details updated successfully.`);
      } else {
        const payload: Record<string, unknown> = {
          fullName: trimmedName,
          email: trimmedEmail,
          phone: trimmedPhone,
          address,
          registrationDate,
          enrollmentDate,
          learningMode,
          course: courseId,
          notes,
        };

        if (validInitialAmount > 0) {
          payload.initialPayment = {
            amountPaid: validInitialAmount,
            paymentMethod,
            paymentDate: enrollmentDate,
            transactionReference,
          };
        }

        const res = await apiRequest<{ success: boolean; message?: string }>('/api/students', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onClose();
        onSuccess(res.message || 'Student registered and enrolled successfully.');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save student record.');
    } finally {
      submitGuardRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Student — ${editingStudent?.studentId}` : 'Add New Student'}
      subtitle={
        isEdit
          ? 'Update learner contact details, dates, mode, and optional administrative notes.'
          : 'Register a learner, create course enrollment, and optionally record an initial fee payment.'
      }
      maxWidthClass="max-w-2xl"
    >
      {formError && (
        <div className="mb-4 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Student ID (Auto)
            </label>
            <input
              type="text"
              value={studentIdPreview}
              readOnly
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 px-3 py-2 font-mono text-slate-600 dark:text-slate-300"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g., Ananya Sharma"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Phone Number *
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 tabular-nums"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Learning Mode *
            </label>
            <select
              value={learningMode}
              onChange={(e) => setLearningMode(e.target.value as 'Online' | 'Offline')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="Online">Online</option>
              <option value="Offline">Offline</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Registration Date *
            </label>
            <input
              type="date"
              value={registrationDate}
              onChange={(e) => setRegistrationDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Enrollment Date *
            </label>
            <input
              type="date"
              value={enrollmentDate}
              onChange={(e) => setEnrollmentDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Course Selection *
            </label>
            <select
              value={courseId}
              disabled={isEdit}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 disabled:opacity-60"
              required
            >
              <option value="">Select a course...</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.courseName} — {formatINR(c.price)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="City, State or full street address"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
          </div>
        </div>

        {/* Initial Fee Details (Create Mode) */}
        {!isEdit && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Initial Fee Details
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Leave initial payment empty or ₹0 if fee will be collected later
                </div>
              </div>
              <StatusText status={livePaymentStatus} />
            </div>

            <div className="grid grid-cols-3 gap-3 py-2 border-y border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Total Course Fee</div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatINR(totalCourseFee)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Initial Payment</div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatINR(validInitialAmount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Remaining Balance</div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatINR(remainingBalance)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Initial Payment (₹ INR)
                </label>
                <input
                  type="number"
                  min="0"
                  max={totalCourseFee > 0 ? totalCourseFee : undefined}
                  step="1"
                  value={initialPaymentAmount}
                  onChange={(e) => setInitialPaymentAmount(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  disabled={validInitialAmount <= 0}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as (typeof PAYMENT_METHODS)[number])
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 disabled:opacity-50"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Transaction Reference
                </label>
                <input
                  type="text"
                  value={transactionReference}
                  disabled={validInitialAmount <= 0}
                  onChange={(e) => setTransactionReference(e.target.value)}
                  placeholder="Optional UTR / Receipt #"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 disabled:opacity-50"
                />
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
            Optional Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Scholarship note, batch preference, or intake remarks..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
          />
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? isEdit
                ? 'Saving...'
                : 'Registering...'
              : isEdit
              ? 'Save Changes'
              : 'Register Student'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

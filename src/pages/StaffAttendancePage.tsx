import { Check, ClipboardCheck, Save, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { type Column, DataTable } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusText } from '../components/ui/StatusBadge';
import { apiRequest } from '../services/api';
import type { StaffMember } from '../types';
import { formatDateInput } from '../utils/formatters';

interface StaffSummaryRow {
  _id: string;
  staffId: string;
  fullName: string;
  handlingSubject: string;
  present: number;
  absent: number;
  total: number;
  percentage: number;
}

export function StaffAttendancePage() {
  const [tab, setTab] = useState<'mark' | 'summary'>('mark');
  const [selectedDate, setSelectedDate] = useState(formatDateInput(new Date()));
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedStaffFilter, setSelectedStaffFilter] = useState('');

  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [statuses, setStatuses] = useState<Record<string, 'Present' | 'Absent'>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});

  const [records, setRecords] = useState<any[]>([]);
  const [summary, setSummary] = useState<StaffSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDailySheet = useCallback(async () => {
    setLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const [stRes, attRes] = await Promise.all([
        apiRequest<{ success: boolean; data: StaffMember[] }>('/api/staff?deleted=0'),
        apiRequest<{ success: boolean; data: { records: any[]; staffSummary: StaffSummaryRow[] } }>(
          `/api/attendance/staff?date=${selectedDate}`
        ),
      ]);

      setStaffList(stRes.data);
      const nextStatuses: Record<string, 'Present' | 'Absent'> = {};
      const nextRemarks: Record<string, string> = {};

      const existingMap = new Map<string, any>();
      for (const r of attRes.data.records) {
        const sid = r.staff?._id ? String(r.staff._id) : String(r.staff);
        existingMap.set(sid, r);
      }

      for (const s of stRes.data) {
        const ex = existingMap.get(s._id);
        nextStatuses[s._id] = ex?.status === 'Absent' ? 'Absent' : 'Present';
        nextRemarks[s._id] = ex?.remarks || '';
      }

      setStatuses(nextStatuses);
      setRemarks(nextRemarks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staff attendance.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  const loadSummaryAndHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ month: selectedMonth });
      if (selectedStaffFilter) params.set('staffId', selectedStaffFilter);
      const res = await apiRequest<{
        success: boolean;
        data: { records: any[]; staffSummary: StaffSummaryRow[] };
      }>(`/api/attendance/staff?${params}`);
      setRecords(res.data.records);
      setSummary(res.data.staffSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monthly staff summary.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedStaffFilter]);

  useEffect(() => {
    if (tab === 'mark') loadDailySheet();
    else loadSummaryAndHistory();
  }, [tab, loadDailySheet, loadSummaryAndHistory]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>(
        '/api/attendance/staff',
        {
          method: 'POST',
          body: JSON.stringify({
            date: selectedDate,
            entries: staffList.map((s) => ({
              staffId: s._id,
              status: statuses[s._id] || 'Present',
              remarks: remarks[s._id] || '',
            })),
          }),
        }
      );
      setFeedback(res.message);
      await loadDailySheet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save staff attendance.');
    } finally {
      setSaving(false);
    }
  };

  const summaryColumns: Column<StaffSummaryRow>[] = [
    {
      key: 'staffId',
      header: 'Staff ID',
      sortValue: (s) => s.staffId,
      render: (s) => <span className="font-mono font-medium">{s.staffId}</span>,
    },
    {
      key: 'fullName',
      header: 'Staff Name',
      sortValue: (s) => s.fullName,
      render: (s) => (
        <div>
          <div className="font-medium">{s.fullName}</div>
          <div className="text-[11px] text-slate-500">{s.handlingSubject}</div>
        </div>
      ),
    },
    {
      key: 'present',
      header: 'Present',
      align: 'right',
      sortValue: (s) => s.present,
      render: (s) => (
        <span className="tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
          {s.present}
        </span>
      ),
    },
    {
      key: 'absent',
      header: 'Absent',
      align: 'right',
      sortValue: (s) => s.absent,
      render: (s) => (
        <span className="tabular-nums text-red-600 dark:text-red-400 font-medium">
          {s.absent}
        </span>
      ),
    },
    {
      key: 'total',
      header: 'Marked Days',
      align: 'right',
      render: (s) => <span className="tabular-nums">{s.total}</span>,
    },
    {
      key: 'percentage',
      header: 'Attendance %',
      align: 'right',
      sortValue: (s) => s.percentage,
      render: (s) => <span className="font-semibold tabular-nums">{s.percentage}%</span>,
    },
  ];

  const historyColumns: Column<any>[] = [
    {
      key: 'date',
      header: 'Date',
      sortValue: (r) => r.date,
      render: (r) => <span className="font-mono font-medium">{r.date}</span>,
    },
    {
      key: 'staff',
      header: 'Staff Member',
      render: (r) => (
        <span>
          {r.staff?.fullName} ({r.staff?.staffId})
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusText status={r.status} />,
    },
    {
      key: 'remarks',
      header: 'Remarks',
      render: (r) => <span className="text-slate-500">{r.remarks || '—'}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Staff Attendance Management
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manual daily attendance marking, editing, monthly percentages, and individual staff logs
        </p>
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-0.5">
        <button
          type="button"
          onClick={() => setTab('mark')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            tab === 'mark'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Daily Marking & Edit
        </button>
        <button
          type="button"
          onClick={() => setTab('summary')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            tab === 'summary'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Monthly Summary & History
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {tab === 'mark' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Attendance Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
            {staffList.length > 0 && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Staff Attendance'}</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                      <th className="px-4 py-2.5 font-semibold">Staff ID</th>
                      <th className="px-4 py-2.5 font-semibold">Name & Subject</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {staffList.map((s) => (
                      <tr key={s._id} className="h-12">
                        <td className="px-4 py-2 font-mono font-medium">{s.staffId}</td>
                        <td className="px-4 py-2">
                          <div className="font-medium">{s.fullName}</div>
                          <div className="text-[11px] text-slate-500">{s.handlingSubject}</div>
                        </td>
                        <td className="px-4 py-2">
                          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                            <button
                              type="button"
                              onClick={() =>
                                setStatuses((prev) => ({ ...prev, [s._id]: 'Present' }))
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium cursor-pointer ${
                                statuses[s._id] === 'Present'
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <Check className="h-3 w-3" />
                              <span>Present</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setStatuses((prev) => ({ ...prev, [s._id]: 'Absent' }))
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-medium cursor-pointer ${
                                statuses[s._id] === 'Absent'
                                  ? 'bg-red-600 text-white'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <X className="h-3 w-3" />
                              <span>Absent</span>
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={remarks[s._id] || ''}
                            onChange={(e) =>
                              setRemarks((prev) => ({ ...prev, [s._id]: e.target.value }))
                            }
                            placeholder="Optional remark"
                            className="w-full max-w-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'summary' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Month
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Filter Staff Member
              </label>
              <select
                value={selectedStaffFilter}
                onChange={(e) => setSelectedStaffFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              >
                <option value="">All Active Staff</option>
                {staffList.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} ({s.staffId})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DataTable
            data={summary}
            columns={summaryColumns}
            rowKey={(s) => s._id}
            loading={loading}
          />

          <div>
            <h3 className="text-sm font-semibold mb-2">Detailed Daily Attendance Log</h3>
            <DataTable
              data={records}
              columns={historyColumns}
              rowKey={(r) => r._id}
              loading={loading}
              emptyState={
                <EmptyState
                  icon={ClipboardCheck}
                  title="No staff attendance records for this month"
                  description="Mark daily staff attendance to view individual date logs and percentages."
                />
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}

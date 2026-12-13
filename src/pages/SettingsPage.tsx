import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  KeyRound,
  Palette,
  Search,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CertificateTemplate } from '../components/certificates/CertificateTemplate';
import { Modal } from '../components/ui/Modal';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { downloadCertificatePdf } from '../utils/certificatePdf';
import { formatDate } from '../utils/formatters';

interface CertificateSettingsData {
  organisationName: string;
  logoUrl: string;
  directorName: string;
  directorSignatureUrl: string;
}

interface IssuedCertificateItem {
  _id: string;
  certificateId: string;
  studentName: string;
  courseName: string;
  issuedAt: string;
  score: number;
  total: number;
  directorName: string;
  directorSignatureUrl?: string;
  instructorName: string;
  organisationName: string;
  logoUrl?: string;
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error('Only PNG, JPG, or WebP images are supported.'));
      return;
    }
    if (file.size > 450 * 1024) {
      reject(new Error('Image must be smaller than 450 KB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
    reader.readAsDataURL(file);
  });
}

export function SettingsPage() {
  const { admin, updateAdminProfile } = useAuth();
  const [fullName, setFullName] = useState(admin?.fullName || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  // Certificate Settings
  const [certSettings, setCertSettings] = useState<CertificateSettingsData>({
    organisationName: 'LearnSphere',
    logoUrl: '',
    directorName: 'Training Director',
    directorSignatureUrl: '',
  });
  const [savingCert, setSavingCert] = useState(false);
  const [certMsg, setCertMsg] = useState<string | null>(null);
  const [certErr, setCertErr] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Issued Certificates
  const [certificates, setCertificates] = useState<IssuedCertificateItem[]>([]);
  const [certSearch, setCertSearch] = useState('');
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [previewCert, setPreviewCert] = useState<IssuedCertificateItem | null>(null);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const modalCertRef = useRef<HTMLDivElement | null>(null);

  const loadCertificateData = useCallback(async () => {
    setLoadingCerts(true);
    try {
      const [settingsRes, listRes] = await Promise.all([
        apiRequest<{ success: boolean; data: CertificateSettingsData }>(
          '/api/settings/certificate'
        ),
        apiRequest<{ success: boolean; data: IssuedCertificateItem[] }>(
          `/api/certificates?limit=25${
            certSearch.trim() ? `&search=${encodeURIComponent(certSearch.trim())}` : ''
          }`
        ),
      ]);
      setCertSettings(settingsRes.data);
      setCertificates(listRes.data);
    } catch {
      // ignore initial error if DB temporarily unavailable
    } finally {
      setLoadingCerts(false);
    }
  }, [certSearch]);

  useEffect(() => {
    loadCertificateData();
  }, [loadCertificateData]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      await updateAdminProfile(fullName);
      setProfileMsg('Administrator profile updated.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    setSavingPw(true);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated successfully.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleCertSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setCertMsg(null);
    setCertErr(null);
    setSavingCert(true);
    try {
      const res = await apiRequest<{ success: boolean; data: CertificateSettingsData }>(
        '/api/settings/certificate',
        {
          method: 'PUT',
          body: JSON.stringify(certSettings),
        }
      );
      setCertSettings(res.data);
      setCertMsg('Certificate settings saved successfully.');
    } catch (err) {
      setCertErr(
        err instanceof Error ? err.message : 'Failed to save certificate settings.'
      );
    } finally {
      setSavingCert(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCertErr(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setCertSettings((prev) => ({ ...prev, logoUrl: dataUrl }));
    } catch (err) {
      setCertErr(err instanceof Error ? err.message : 'Invalid logo image.');
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCertErr(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setCertSettings((prev) => ({ ...prev, directorSignatureUrl: dataUrl }));
    } catch (err) {
      setCertErr(err instanceof Error ? err.message : 'Invalid signature image.');
    }
  };

  const handleDownloadSample = async () => {
    if (!previewRef.current) return;
    setDownloadingPdf(true);
    try {
      await downloadCertificatePdf(
        previewRef.current,
        'Ananya Sharma',
        'MERN Stack Development'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadIssued = async (cert: IssuedCertificateItem) => {
    if (!modalCertRef.current) return;
    setDownloadingPdf(true);
    try {
      await downloadCertificatePdf(
        modalCertRef.current,
        cert.studentName,
        cert.courseName
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
          Portal &amp; Certificate Settings
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage administrator profile, security credentials, appearance, and certificate branding
        </p>
      </div>

      {/* Appearance */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-7 w-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
            <Palette className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <div className="text-sm font-semibold">Theme Preference</div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose Light, Dark, or follow your operating system preference automatically.
            </p>
          </div>
        </div>
        <ThemeSwitcher />
      </div>

      {/* Certificate Settings */}
      <form
        onSubmit={handleCertSave}
        className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Award className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <span>Certificate Branding &amp; Signatories</span>
          </div>
          <button
            type="button"
            onClick={handleDownloadSample}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{downloadingPdf ? 'Generating PDF...' : 'Download Sample PDF'}</span>
          </button>
        </div>

        {certMsg && (
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>{certMsg}</span>
          </div>
        )}
        {certErr && <div className="text-red-600 dark:text-red-400">{certErr}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Organisation Name</label>
            <input
              type="text"
              value={certSettings.organisationName}
              onChange={(e) =>
                setCertSettings((prev) => ({
                  ...prev,
                  organisationName: e.target.value,
                }))
              }
              required
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Training Director Name</label>
            <input
              type="text"
              value={certSettings.directorName}
              onChange={(e) =>
                setCertSettings((prev) => ({
                  ...prev,
                  directorName: e.target.value,
                }))
              }
              required
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
          </div>

          {/* Logo Upload */}
          <div className="space-y-2">
            <label className="block font-medium">Organisation Logo (PNG / JPG / WebP &lt; 450KB)</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {certSettings.logoUrl && (
                <button
                  type="button"
                  onClick={() => setCertSettings((prev) => ({ ...prev, logoUrl: '' }))}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-red-600 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
            {certSettings.logoUrl && (
              <div className="h-12 w-32 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 p-1.5 flex items-center justify-center">
                <img
                  src={certSettings.logoUrl}
                  alt="Organisation logo"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
          </div>

          {/* Director Signature Upload */}
          <div className="space-y-2">
            <label className="block font-medium">Training Director Signature Image</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Signature</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleSignatureUpload}
                  className="hidden"
                />
              </label>
              {certSettings.directorSignatureUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setCertSettings((prev) => ({
                      ...prev,
                      directorSignatureUrl: '',
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900 px-2.5 py-1.5 text-red-600 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
            {certSettings.directorSignatureUrl && (
              <div className="h-12 w-40 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 p-1.5 flex items-center justify-center">
                <img
                  src={certSettings.directorSignatureUrl}
                  alt="Director signature"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
          </div>
        </div>

        {/* Live Scalable Preview */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950 p-3 overflow-x-auto">
          <div className="text-[11px] font-medium text-slate-500 mb-2">
            Live Certificate Preview (Program Instructor populates automatically from each course&apos;s assigned trainer)
          </div>
          <div
            style={{
              width: '673px',
              height: '476px',
              overflow: 'hidden',
              margin: '0 auto',
              borderRadius: '8px',
              boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
            }}
          >
            <div style={{ transform: 'scale(0.6)', transformOrigin: 'top left' }}>
              <CertificateTemplate
                ref={previewRef}
                certificateId="CERT-2026-0001"
                studentName="Ananya Sharma"
                courseName="MERN Stack Development"
                issuedAt={new Date()}
                organisationName={certSettings.organisationName}
                logoUrl={certSettings.logoUrl}
                directorName={certSettings.directorName}
                directorSignatureUrl={certSettings.directorSignatureUrl}
                instructorName="MADHU"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingCert}
          className="rounded-lg bg-teal-600 px-4 py-2 font-medium text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
        >
          {savingCert ? 'Saving...' : 'Save Certificate Settings'}
        </button>
      </form>

      {/* Issued Certificates Directory */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold">Issued Certificates</div>
            <p className="text-slate-500 dark:text-slate-400">
              Preview or download A4 landscape PDF certificates automatically issued on quiz pass
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={certSearch}
              onChange={(e) => setCertSearch(e.target.value)}
              placeholder="Search certificate ID, student, or course..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5"
            />
          </div>
        </div>

        {loadingCerts ? (
          <div className="py-6 text-center text-slate-500">Loading certificates...</div>
        ) : certificates.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 py-6 text-center text-slate-500">
            No certificates issued yet. Certificates auto-issue once a student passes a final course quiz.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Certificate ID</th>
                  <th className="py-2 pr-3 font-medium">Student</th>
                  <th className="py-2 pr-3 font-medium">Course</th>
                  <th className="py-2 pr-3 font-medium">Score</th>
                  <th className="py-2 pr-3 font-medium">Issued On</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {certificates.map((cert) => (
                  <tr key={cert._id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {cert.certificateId}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">{cert.studentName}</td>
                    <td className="py-2.5 pr-3">{cert.courseName}</td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      {cert.score}/{cert.total}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-500">
                      {formatDate(cert.issuedAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setPreviewCert(cert)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview &amp; PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleProfileSave}
          className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Administrator Profile</span>
          </div>

          {profileMsg && (
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>{profileMsg}</span>
            </div>
          )}
          {profileErr && <div className="text-red-600 dark:text-red-400">{profileErr}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Admin ID</label>
              <input
                type="text"
                value={admin?.adminId || ''}
                disabled
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono opacity-75"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Email Address</label>
              <input
                type="email"
                value={admin?.email || ''}
                disabled
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 opacity-75"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
              required
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {savingProfile ? 'Saving...' : 'Update Profile'}
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordSave}
          className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xs space-y-4 text-xs"
        >
          <div className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span>Security &amp; Password</span>
          </div>

          {pwMsg && (
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>{pwMsg}</span>
            </div>
          )}
          {pwErr && <div className="text-red-600 dark:text-red-400">{pwErr}</div>}

          <div className="space-y-3">
            <div>
              <label className="block font-medium mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 font-medium text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {savingPw ? 'Updating...' : 'Change Password'}
          </button>
        </form>
      </div>

      {/* Preview & PDF Modal for Issued Certificate */}
      <Modal
        open={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        title={previewCert ? `Certificate ${previewCert.certificateId}` : ''}
        subtitle={
          previewCert
            ? `${previewCert.studentName} · ${previewCert.courseName}`
            : ''
        }
        maxWidthClass="max-w-4xl"
      >
        {previewCert && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() => handleDownloadIssued(previewCert)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
              </button>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-3">
              <div
                style={{
                  width: '729px',
                  height: '516px',
                  overflow: 'hidden',
                  margin: '0 auto',
                }}
              >
                <div style={{ transform: 'scale(0.65)', transformOrigin: 'top left' }}>
                  <CertificateTemplate
                    ref={modalCertRef}
                    certificateId={previewCert.certificateId}
                    studentName={previewCert.studentName}
                    courseName={previewCert.courseName}
                    issuedAt={previewCert.issuedAt}
                    directorName={previewCert.directorName}
                    directorSignatureUrl={previewCert.directorSignatureUrl}
                    instructorName={previewCert.instructorName}
                    organisationName={previewCert.organisationName}
                    logoUrl={previewCert.logoUrl}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

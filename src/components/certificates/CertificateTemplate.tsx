import React from 'react';

export interface CertificateTemplateProps {
  certificateId: string;
  studentName: string;
  courseName: string;
  issuedAt: string | Date;
  directorName?: string;
  directorSignatureUrl?: string;
  instructorName?: string;
  organisationName?: string;
  logoUrl?: string;
  verifyBaseUrl?: string;
}

function formatCertificateDate(input: string | Date): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input || '');
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * A4 Landscape Certificate Template (1122 x 794 logical px).
 * Uses explicit hex/rgba colors so html2canvas captures accurately under Tailwind v4.
 */
export const CertificateTemplate = React.forwardRef<
  HTMLDivElement,
  CertificateTemplateProps
>(function CertificateTemplate(
  {
    certificateId,
    studentName,
    courseName,
    issuedAt,
    directorName = 'Training Director',
    directorSignatureUrl = '',
    instructorName = 'Program Instructor',
    organisationName = 'LearnSphere',
    logoUrl = '',
    verifyBaseUrl,
  },
  ref
) {
  const formattedDate = formatCertificateDate(issuedAt);
  const origin =
    verifyBaseUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://learnsphere.edu');
  const verifyUrl = `${origin}/api/public/certificates/verify/${encodeURIComponent(
    certificateId
  )}`;

  return (
    <div
      ref={ref}
      style={{
        width: '1122px',
        height: '794px',
        backgroundColor: '#fdfefd',
        color: '#0f172a',
        position: 'relative',
        overflow: 'hidden',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        boxSizing: 'border-box',
      }}
    >
      {/* Top-Left Teal & Green Flowing Wave Accent */}
      <svg
        viewBox="0 0 520 340"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '520px',
          height: '340px',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <linearGradient id="certWaveTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0f766e" />
            <stop offset="55%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <path
          d="M0,0 L460,0 C360,55 310,120 205,155 C115,185 65,245 0,320 Z"
          fill="url(#certWaveTop)"
          opacity="0.92"
        />
        <path
          d="M0,0 L350,0 C275,55 215,95 140,125 C75,150 38,200 0,255 Z"
          fill="#065f46"
          opacity="0.45"
        />
        <path
          d="M0,25 C130,30 220,95 315,75 C395,58 440,15 505,0"
          fill="none"
          stroke="#a7f3d0"
          strokeWidth="2.5"
          opacity="0.7"
        />
      </svg>

      {/* Bottom-Right Teal & Green Flowing Wave Accent */}
      <svg
        viewBox="0 0 540 320"
        style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: '540px',
          height: '320px',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <linearGradient id="certWaveBottom" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="55%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
        </defs>
        <path
          d="M540,320 L80,320 C175,260 235,205 335,170 C425,138 485,80 540,10 Z"
          fill="url(#certWaveBottom)"
          opacity="0.92"
        />
        <path
          d="M540,320 L195,320 C270,270 330,225 405,190 C465,162 505,115 540,65 Z"
          fill="#065f46"
          opacity="0.4"
        />
      </svg>

      {/* Inner Architectural Border Frame */}
      <div
        style={{
          position: 'absolute',
          inset: '26px',
          border: '1.5px solid #cbd5e1',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: '33px',
          border: '1px solid #d1fae5',
          pointerEvents: 'none',
        }}
      />

      {/* Top-Right Organisation Logo & Brand */}
      <div
        style={{
          position: 'absolute',
          top: '52px',
          right: '64px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          zIndex: 2,
        }}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={organisationName}
            crossOrigin="anonymous"
            style={{
              height: '48px',
              maxWidth: '140px',
              objectFit: 'contain',
            }}
          />
        ) : (
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              backgroundColor: '#0f766e',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '18px',
              letterSpacing: '-0.02em',
            }}
          >
            {(organisationName || 'L').charAt(0).toUpperCase()}
          </div>
        )}
        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '16px',
              fontWeight: 700,
              color: '#0f172a',
              letterSpacing: '-0.01em',
            }}
          >
            {organisationName || 'LearnSphere'}
          </div>
          <div
            style={{
              fontSize: '10px',
              fontWeight: 600,
              color: '#0d9488',
              textTransform: 'uppercase',
              letterSpacing: '0.14em',
            }}
          >
            Accredited Learning Portal
          </div>
        </div>
      </div>

      {/* Gold Rosette Seal Emblem */}
      <div
        style={{
          position: 'absolute',
          top: '188px',
          left: '112px',
          width: '104px',
          height: '138px',
          zIndex: 2,
        }}
      >
        <svg viewBox="0 0 110 145" style={{ width: '100%', height: '100%' }}>
          <defs>
            <linearGradient id="goldSeal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          {/* Ribbon Tails */}
          <polygon points="34,82 22,138 42,126 52,140 52,85" fill="#0f766e" />
          <polygon points="76,82 88,138 68,126 58,140 58,85" fill="#065f46" />
          {/* Scalloped Gold Seal */}
          <circle cx="55" cy="52" r="40" fill="url(#goldSeal)" />
          <circle
            cx="55"
            cy="52"
            r="34"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="1.8"
            strokeDasharray="3 2"
          />
          <circle cx="55" cy="52" r="27" fill="#d97706" opacity="0.35" />
          <text
            x="55"
            y="49"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontWeight="700"
            letterSpacing="1.2"
          >
            VERIFIED
          </text>
          <text
            x="55"
            y="62"
            textAnchor="middle"
            fill="#fef3c7"
            fontSize="8.5"
            fontWeight="600"
            letterSpacing="1"
          >
            EXCELLENCE
          </text>
        </svg>
      </div>

      {/* Main Centered Certificate Copy */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '86px 120px 58px 120px',
          boxSizing: 'border-box',
          textAlign: 'center',
        }}
      >
        {/* Title Block */}
        <div>
          <h1
            style={{
              margin: 0,
              fontSize: '48px',
              fontWeight: 800,
              letterSpacing: '0.16em',
              color: '#0f172a',
              fontFamily: "'Georgia', 'Times New Roman', serif",
              lineHeight: 1.08,
            }}
          >
            CERTIFICATE
          </h1>
          <div
            style={{
              marginTop: '8px',
              fontSize: '16px',
              fontWeight: 700,
              letterSpacing: '0.38em',
              color: '#0d9488',
              textTransform: 'uppercase',
            }}
          >
            OF COMPLETION
          </div>
        </div>

        {/* Recipient & Statement */}
        <div style={{ maxWidth: '720px', width: '100%' }}>
          <div
            style={{
              fontSize: '15px',
              color: '#475569',
              letterSpacing: '0.04em',
              marginBottom: '12px',
            }}
          >
            This is to certify that
          </div>

          <div
            style={{
              display: 'inline-block',
              minWidth: '420px',
              padding: '0 28px 10px 28px',
              borderBottom: '2px solid #0d9488',
              fontFamily: "'Georgia', 'Brush Script MT', serif",
              fontStyle: 'italic',
              fontWeight: 700,
              fontSize: '42px',
              color: '#0f766e',
              lineHeight: 1.15,
            }}
          >
            {studentName || 'Student Name'}
          </div>

          <p
            style={{
              marginTop: '24px',
              marginBottom: '14px',
              fontSize: '16px',
              lineHeight: 1.7,
              color: '#334155',
            }}
          >
            has successfully completed the course{' '}
            <strong style={{ color: '#0f172a', fontWeight: 700 }}>
              {courseName || 'Course Title'}
            </strong>{' '}
            on <strong style={{ color: '#0f172a' }}>{formattedDate}</strong>. Their
            dedication and commitment to the learning process are truly commendable.
          </p>

          <div
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: '#0f766e',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            Awarded on {formattedDate}
          </div>
        </div>

        {/* Bottom Two Signature Blocks + Metadata Footer */}
        <div style={{ width: '100%' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '80px',
              maxWidth: '760px',
              margin: '0 auto',
            }}
          >
            {/* Training Director */}
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div
                style={{
                  height: '52px',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  marginBottom: '6px',
                }}
              >
                {directorSignatureUrl ? (
                  <img
                    src={directorSignatureUrl}
                    alt={directorName}
                    crossOrigin="anonymous"
                    style={{
                      maxHeight: '48px',
                      maxWidth: '180px',
                      objectFit: 'contain',
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontFamily: "'Georgia', serif",
                      fontStyle: 'italic',
                      fontSize: '20px',
                      color: '#334155',
                    }}
                  >
                    {directorName}
                  </span>
                )}
              </div>
              <div style={{ borderTop: '1.5px solid #64748b', paddingTop: '7px' }}>
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  {directorName || 'Training Director'}
                </div>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    marginTop: '2px',
                  }}
                >
                  Training Director
                </div>
              </div>
            </div>

            {/* Program Instructor */}
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div
                style={{
                  height: '52px',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  marginBottom: '6px',
                }}
              >
                <span
                  style={{
                    fontFamily: "'Georgia', serif",
                    fontStyle: 'italic',
                    fontSize: '20px',
                    color: '#334155',
                  }}
                >
                  {instructorName || 'Program Instructor'}
                </span>
              </div>
              <div style={{ borderTop: '1.5px solid #64748b', paddingTop: '7px' }}>
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  {instructorName || 'Program Instructor'}
                </div>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    marginTop: '2px',
                  }}
                >
                  Program Instructor
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: '26px',
              display: 'flex',
              justifyContent: 'center',
              gap: '20px',
              fontSize: '10px',
              color: '#64748b',
              fontFamily: 'ui-monospace, SFMono-Regular, monospace',
            }}
          >
            <span>Certificate ID: {certificateId}</span>
            <span>·</span>
            <span>Verify: {verifyUrl}</span>
          </div>
        </div>
      </div>
    </div>
  );
});

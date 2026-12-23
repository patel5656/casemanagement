import React, { useState } from 'react';
import { Eye, EyeOff, Globe, ArrowLeft, Users, UserCheck, Shield, Briefcase, UserCog, CheckCircle2, FileCheck2 } from 'lucide-react';
import { UserRole } from '../../types';
import loginBg from '../../assets/login-bg.png';
import { api } from '../../services/api';

interface LoginPageProps {
  onLogin: (role: UserRole, email: string) => void;
}

// ── All quick-login roles (bottom pills) ──────────────────────────────────────
const QUICK_ROLES: { label: string; email: string; role: UserRole }[] = [
  { label: 'Super Admin', email: 'superadmin@babelglobal.com', role: 'superadmin' },
  { label: 'Admin / Manager', email: 'admin@babelglobal.com', role: 'admin' },
  { label: 'Drafter', email: 'writer@babelglobal.com', role: 'writer' },
  { label: 'Reviewer', email: 'reviewer@babelglobal.com', role: 'reviewer' },
  { label: 'Client Portal', email: 'test@gmail.com', role: 'client' }
];

// ── Team sub-roles shown after clicking "Babel Global Team" ────────────────────────
const TEAM_SUB_ROLES: {
  label: string;
  description: string;
  email: string;
  role: UserRole;
  icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
  color: string;
  border: string;
  hoverBg: string;
  hoverBorder: string;
  hoverText: string;
}[] = [
    {
      label: 'Administrator / Case Manager',
      description: 'Manage day-to-day cases, clients, tasks & staff assignments',
      email: 'admin@babelglobal.com',
      role: 'admin',
      icon: UserCog,
      color: '#2563eb',
      border: 'rgba(37,99,235,0.25)',
      hoverBg: 'rgba(37,99,235,0.1)',
      hoverBorder: 'rgba(37,99,235,0.55)',
      hoverText: '#2563eb',
    },
    {
      label: 'Drafter / Researcher',
      description: 'Draft petitions, research evidence & prepare recommendation letters',
      email: 'writer@babelglobal.com',
      role: 'writer',
      icon: Briefcase,
      color: '#7c3aed',
      border: 'rgba(124,58,237,0.25)',
      hoverBg: 'rgba(124,58,237,0.1)',
      hoverBorder: 'rgba(124,58,237,0.55)',
      hoverText: '#7c3aed',
    },
    {
      label: 'Reviewer / Legal Auditor',
      description: 'Audit petition drafts, manage redlines & approve filings',
      email: 'reviewer@babelglobal.com',
      role: 'reviewer',
      icon: FileCheck2,
      color: '#059669',
      border: 'rgba(5,150,105,0.25)',
      hoverBg: 'rgba(5,150,105,0.1)',
      hoverBorder: 'rgba(5,150,105,0.55)',
      hoverText: '#059669',
    },
    {
      label: 'Super Administrator',
      description: 'Full system control, staff permissions & workflow management',
      email: 'superadmin@babelglobal.com',
      role: 'superadmin',
      icon: Shield,
      color: '#f59e0b',
      border: 'rgba(245,158,11,0.25)',
      hoverBg: 'rgba(245,158,11,0.1)',
      hoverBorder: 'rgba(245,158,11,0.55)',
      hoverText: '#d97706',
    },
  ];

// Step type: 'accountType' | 'teamSubRole' | 'loginForm' | 'forgotPassword' | 'resetPassword'
type Step = 'accountType' | 'teamSubRole' | 'loginForm' | 'forgotPassword' | 'resetPassword';

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [step, setStep] = useState<Step>('accountType');
  const [accountType, setAccountType] = useState<'team' | 'client' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [selectedSubRole, setSelectedSubRole] = useState<typeof TEAM_SUB_ROLES[0] | null>(null);

  // Forgot / Reset Password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // ── Handlers ──────────────────────────────────────────────────────────────

  // Step 1: Account Type selected
  const handleAccountType = (type: 'team' | 'client') => {
    setAccountType(type);
    setError('');
    if (type === 'client') {
      setEmail('');
      setPassword('');
      setStep('loginForm');
    } else {
      setStep('teamSubRole');
    }
  };

  // Helper to run actual auth call
  const performLogin = async (emailVal: string, passwordVal: string) => {
    setError('');
    setIsLoading(true);
    try {
      const data = await api.post('/auth/login', {
        email: emailVal,
        password: passwordVal,
        ...(accountType ? { portalType: accountType } : {}),
        ...(selectedSubRole?.role ? { expectedRole: selectedSubRole.role } : {})
      });
      if (data.success && data.token) {
        const role = (data.user.role || '').toLowerCase() as UserRole;
        if (accountType === 'client' && role !== 'client') {
          throw new Error('This is not a client account. Please sign in through the Babel Global Team portal.');
        }
        if (accountType === 'team' && role === 'client') {
          throw new Error('Client accounts cannot sign in through the Team portal. Please use Client Sign In.');
        }
        if (selectedSubRole?.role && role !== selectedSubRole.role.toLowerCase()) {
          throw new Error(`This account does not match the selected role (${selectedSubRole.label}).`);
        }
        localStorage.setItem('jwt_token', data.token);
        onLogin(role, data.user.email);
        return;
      }
      throw new Error(data.error || 'Authentication failed');
    } catch (err: any) {
      setError(err.message || 'Failed to connect to authentication server. Please check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 1b: Team sub-role selected -> open dedicated login form for this role
  const handleTeamSubRole = (sub: typeof TEAM_SUB_ROLES[0]) => {
    setSelectedSubRole(sub);
    setEmail('');
    setPassword('');
    setError('');
    setStep('loginForm');
  };

  // Quick pill prefill: show credentials on login form before signing in
  const handleQuickRole = (r: typeof QUICK_ROLES[0]) => {
    setAccountType(r.role === 'client' ? 'client' : 'team');
    setSelectedSubRole(
      r.role === 'client'
        ? null
        : TEAM_SUB_ROLES.find((sub) => sub.role === r.role) || null
    );
    setEmail(r.email);
    setPassword('password123');
    setShowPassword(true);
    setError('');
    setStep('loginForm');
  };

  // Back button
  const handleBack = () => {
    setError('');
    setSuccessMsg('');
    if (step === 'resetPassword') {
      setStep('forgotPassword');
      return;
    }
    if (step === 'forgotPassword') {
      setStep('loginForm');
      return;
    }
    if (step === 'loginForm' && accountType === 'team') {
      setStep('teamSubRole');
      setSelectedSubRole(null);
      setEmail('');
      setPassword('');
    } else {
      setStep('accountType');
      setAccountType(null);
      setSelectedSubRole(null);
      setEmail('');
      setPassword('');
    }
  };

  // Forgot Password -> Request OTP from backend
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const targetEmail = resetEmail.trim();
    if (!targetEmail) {
      setError('Please enter your account email address.');
      return;
    }
    setIsLoading(true);
    try {
      const endpoint = accountType === 'team' ? '/auth/admin/forgot-password' : '/auth/forgot-password';
      const data = await api.post(endpoint, { email: targetEmail });
      if (data.success) {
        setSuccessMsg(data.message || 'Verification OTP sent to your email. Enter the code below to reset your password.');
        setStep('resetPassword');
      } else {
        throw new Error(data.error || 'Unable to send password reset OTP.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to request password reset. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Reset Password -> Submit OTP + New Password to backend
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!/^\d{6}$/.test(resetOtp.trim())) {
      setError('Please enter a valid 6-digit numeric verification code (OTP).');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      const endpoint = accountType === 'team' ? '/auth/admin/reset-password' : '/auth/reset-password';
      const data = await api.post(endpoint, {
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        password: newPassword
      });
      if (data.success) {
        setEmail(resetEmail.trim());
        setPassword('');
        setResetOtp('');
        setNewPassword('');
        setConfirmNewPassword('');
        setSuccessMsg('Password reset successfully. Please sign in with your new password.');
        setStep('loginForm');
      } else {
        throw new Error(data.error || 'Failed to reset password.');
      }
    } catch (err: any) {
      setError(err.message || 'Invalid OTP or reset failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    if (!email || !password) { setError('Please enter email and password.'); return; }
    performLogin(email, password);
  };

  // ── Heading / subtitle per step ───────────────────────────────────────────
  const heading = step === 'accountType'
    ? 'Welcome Back!'
    : step === 'teamSubRole'
      ? 'Select Your Role'
      : step === 'forgotPassword'
        ? 'Reset Password'
        : step === 'resetPassword'
          ? 'Verify Code & Set Password'
          : accountType === 'client'
            ? 'Client Sign In'
            : selectedSubRole?.role === 'superadmin'
              ? 'Super Admin Sign In'
              : selectedSubRole?.role === 'writer'
                ? 'Drafter Sign In'
                : selectedSubRole?.role === 'reviewer'
                  ? 'Reviewer Sign In'
                  : selectedSubRole?.role === 'admin'
                    ? 'Administrator Sign In'
                    : `Sign In — ${selectedSubRole?.label ?? 'Babel Global Team'}`;

  const subtitle = step === 'accountType'
    ? 'Please select your account type to continue.'
    : step === 'teamSubRole'
      ? 'Choose your team role to access the correct workspace.'
      : step === 'forgotPassword'
        ? 'Enter your registered email to receive a password reset OTP.'
        : step === 'resetPassword'
          ? `Enter the verification code sent to ${resetEmail} and choose a new password.`
          : accountType === 'client'
            ? 'Enter your credentials to access your client portal.'
            : selectedSubRole?.role === 'superadmin'
              ? 'Enter your super administrator credentials to access full system control.'
              : selectedSubRole?.role === 'writer'
                ? 'Enter your drafter credentials to access drafting & petition workspaces.'
                : selectedSubRole?.role === 'reviewer'
                  ? 'Enter your reviewer credentials to audit drafts and approvals.'
                  : selectedSubRole?.role === 'admin'
                    ? 'Enter your administrator credentials to access your workspace.'
                    : 'Enter your credentials to access your workspace.';

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center p-4 font-sans" style={{ background: '#f0f2f5' }}>
      <div
        className="flex w-full overflow-hidden"
        style={{
          maxWidth: '960px',
          height: 'min(640px, calc(100vh - 2rem))',
          borderRadius: '20px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.18)',
          background: '#ffffff',
        }}
      >
        {/* ═══════════════════ LEFT — Photo ═══════════════════ */}
        <div className="hidden md:block relative flex-shrink-0 h-full" style={{ width: '46%' }}>
          <img
            src={loginBg}
            alt="Immigration Law Office"
            className="w-full h-full object-cover"
            style={{ display: 'block' }}
          />
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.58) 0%, rgba(0,0,0,0.08) 50%, transparent 100%)' }}
          />
          {/* Brand badge */}
          <div
            className="absolute top-6 left-6 flex items-center gap-2 px-3 py-2 rounded-xl"
            style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)' }}
          >
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#2563eb,#7c3aed)' }}>
              <Globe className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-sm tracking-tight">Babel Global</span>
            <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded" style={{ background: 'rgba(37,99,235,0.55)', color: '#93c5fd', letterSpacing: '0.08em' }}>
              Case OS
            </span>
          </div>
          {/* Caption */}
          <div className="absolute bottom-6 left-6 right-6">
            <p className="text-white font-bold text-xl leading-snug drop-shadow-lg">
              EB-2 NIW Immigration<br />Case Management
            </p>
            <p className="text-slate-300 text-xs mt-1 drop-shadow">Trusted by immigration attorneys across the USA.</p>
          </div>
        </div>

        {/* ═══════════════════ RIGHT — Form panel ═══════════════════ */}
        <div className="flex-1 flex flex-col overflow-y-auto px-8 sm:px-12 py-6" style={{ background: '#ffffff' }}>
          <div className="my-auto w-full">

            {/* Mobile brand */}
            <div className="md:hidden flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#2563eb,#7c3aed)' }}>
                <Globe className="w-4 h-4 text-white" />
              </div>
              <span className="font-black text-slate-800 text-lg">Babel Global</span>
            </div>

            {/* Back button (shown on step 1b and form) */}
            {step !== 'accountType' && (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-700 transition-colors cursor-pointer mb-5 w-fit"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {/* Heading */}
            <h1 className="font-black text-slate-800 mb-1" style={{ fontSize: '1.75rem', letterSpacing: '-0.02em' }}>
              {heading}
            </h1>
            <p className="text-slate-500 text-sm mb-6">{subtitle}</p>

            {/* Error */}
            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                {error}
              </div>
            )}

            {/* Success */}
            {successMsg && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ══════════════════════════════════════════
              STEP 1 — Account Type
          ══════════════════════════════════════════ */}
            {step === 'accountType' && (
              <div className="space-y-3">
                {/* Babel Global Team */}
                <button
                  type="button"
                  onClick={() => handleAccountType('team')}
                  className="group w-full text-left flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-200 cursor-pointer"
                  style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0' }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.background = '#eff6ff';
                    el.style.border = '1.5px solid #2563eb';
                    el.style.transform = 'translateY(-1px)';
                    el.style.boxShadow = '0 8px 24px rgba(37,99,235,0.12)';
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.background = '#f8fafc';
                    el.style.border = '1.5px solid #e2e8f0';
                    el.style.transform = 'translateY(0)';
                    el.style.boxShadow = 'none';
                  }}
                >
                  <div className="w-12 h-12 rounded-xl flex-shrink-0 flex items-center justify-center" style={{ background: 'linear-gradient(135deg,rgba(37,99,235,0.15),rgba(37,99,235,0.05))', border: '1.5px solid rgba(37,99,235,0.2)' }}>
                    <Users className="w-6 h-6" style={{ color: '#2563eb' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 text-sm">Babel Global Team</p>
                    <p className="text-xs text-slate-500 mt-0.5">Super Admin · Administrator · Drafter · Reviewer</p>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-slate-400 rotate-180 group-hover:text-blue-600 transition-colors flex-shrink-0" />
                </button>

                {/* Client */}
                <button
                  type="button"
                  onClick={() => handleAccountType('client')}
                  className="group w-full text-left flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-200 cursor-pointer"
                  style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0' }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.background = '#f5f3ff';
                    el.style.border = '1.5px solid #7c3aed';
                    el.style.transform = 'translateY(-1px)';
                    el.style.boxShadow = '0 8px 24px rgba(124,58,237,0.12)';
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.background = '#f8fafc';
                    el.style.border = '1.5px solid #e2e8f0';
                    el.style.transform = 'translateY(0)';
                    el.style.boxShadow = 'none';
                  }}
                >
                  <div className="w-12 h-12 rounded-xl flex-shrink-0 flex items-center justify-center" style={{ background: 'linear-gradient(135deg,rgba(124,58,237,0.15),rgba(124,58,237,0.05))', border: '1.5px solid rgba(124,58,237,0.2)' }}>
                    <UserCheck className="w-6 h-6" style={{ color: '#7c3aed' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-800 text-sm">Client</p>
                    <p className="text-xs text-slate-500 mt-0.5">Track your case progress, upload documents & communicate with your team</p>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-slate-400 rotate-180 group-hover:text-violet-600 transition-colors flex-shrink-0" />
                </button>

                {/* Trust note */}
                <p className="text-center text-[11px] text-slate-400 pt-1">🔒 256-bit SSL encrypted · GDPR compliant</p>
              </div>
            )}

            {/* ══════════════════════════════════════════
              STEP 1b — Team Sub-Role Picker
          ══════════════════════════════════════════ */}
            {step === 'teamSubRole' && (
              <div className="space-y-3">
                {TEAM_SUB_ROLES.map((sub) => {
                  const Icon = sub.icon;
                  return (
                    <button
                      key={sub.label}
                      type="button"
                      onClick={() => handleTeamSubRole(sub)}
                      className="group w-full text-left flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-200 cursor-pointer"
                      style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0' }}
                      onMouseEnter={(e) => {
                        const el = e.currentTarget as HTMLElement;
                        el.style.background = sub.hoverBg;
                        el.style.border = `1.5px solid ${sub.hoverBorder}`;
                        el.style.transform = 'translateY(-1px)';
                        el.style.boxShadow = `0 8px 24px ${sub.hoverBg}`;
                      }}
                      onMouseLeave={(e) => {
                        const el = e.currentTarget as HTMLElement;
                        el.style.background = '#f8fafc';
                        el.style.border = '1.5px solid #e2e8f0';
                        el.style.transform = 'translateY(0)';
                        el.style.boxShadow = 'none';
                      }}
                    >
                      <div
                        className="w-11 h-11 rounded-xl flex-shrink-0 flex items-center justify-center"
                        style={{
                          background: `${sub.hoverBg}`,
                          border: `1.5px solid ${sub.border}`,
                        }}
                      >
                        <Icon className="w-5 h-5" style={{ color: sub.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-800 text-sm">{sub.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{sub.description}</p>
                      </div>
                      <ArrowLeft className="w-4 h-4 text-slate-400 rotate-180 flex-shrink-0" style={{ color: sub.color }} />
                    </button>
                  );
                })}
              </div>
            )}

            {/* ══════════════════════════════════════════
              STEP 2 — Login Form
          ══════════════════════════════════════════ */}
            {step === 'loginForm' && (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      accountType === 'client'
                        ? 'Enter client email (e.g. client@example.com)'
                        : selectedSubRole?.role === 'superadmin'
                          ? 'Enter super admin email (e.g. superadmin@babelglobal.com)'
                          : selectedSubRole?.role === 'writer'
                            ? 'Enter drafter email (e.g. writer@babelglobal.com)'
                            : 'Enter administrator email (e.g. admin@babelglobal.com)'
                    }
                    className="w-full rounded-xl px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all"
                    style={{ border: '1.5px solid #e2e8f0', background: '#f8fafc' }}
                    onFocus={(e) => {
                      e.currentTarget.style.border = '1.5px solid #2563eb';
                      e.currentTarget.style.background = '#fff';
                      e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37,99,235,0.1)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.border = '1.5px solid #e2e8f0';
                      e.currentTarget.style.background = '#f8fafc';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  />
                </div>

                {/* Password */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-sm font-semibold text-slate-700">Password</label>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setError('');
                        setSuccessMsg('');
                        setResetEmail(email || '');
                        setStep('forgotPassword');
                      }}
                      className="text-xs font-semibold cursor-pointer hover:underline"
                      style={{ color: '#2563eb' }}
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl px-4 py-3 pr-11 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all"
                      style={{ border: '1.5px solid #e2e8f0', background: '#f8fafc' }}
                      onFocus={(e) => {
                        e.currentTarget.style.border = '1.5px solid #2563eb';
                        e.currentTarget.style.background = '#fff';
                        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(37,99,235,0.1)';
                      }}
                      onBlur={(e) => {
                        e.currentTarget.style.border = '1.5px solid #e2e8f0';
                        e.currentTarget.style.background = '#f8fafc';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Quick Demo Autofill Hint Pill */}
                  {selectedSubRole && (
                    <div className="mt-2.5 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(selectedSubRole.email);
                          setPassword('password123');
                        }}
                        className="text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer py-1 px-2.5 rounded-lg border hover:opacity-85"
                        style={{
                          color: selectedSubRole.color,
                          borderColor: selectedSubRole.border,
                          backgroundColor: selectedSubRole.hoverBg,
                        }}
                        title="Click to autofill default testing credentials"
                      >
                        <span>⚡ Quick Autofill Demo:</span>
                        <span className="font-mono text-[11px] font-semibold underline">{selectedSubRole.email}</span>
                      </button>
                    </div>
                  )}
                  {accountType === 'client' && (
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEmail('test@gmail.com');
                          setPassword('password123');
                        }}
                        className="w-full text-xs font-medium flex items-center justify-between py-2 px-3 rounded-xl border text-purple-700 bg-purple-50/80 border-purple-200 hover:bg-purple-100 transition-all cursor-pointer"
                        title="Click to autofill default testing credentials"
                      >
                        <span className="flex items-center gap-1.5 font-bold">⚡ Quick Autofill Demo Client:</span>
                        <span className="font-mono text-[11px] font-semibold underline">test@gmail.com</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          performLogin('test@gmail.com', 'password123');
                        }}
                        className="w-full text-xs font-bold flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-sm transition-all cursor-pointer"
                      >
                        <span>🚀 1-Click Instant Demo Client Login</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Login Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 rounded-xl text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer mt-1"
                  style={{
                    background: isLoading
                      ? '#93c5fd'
                      : selectedSubRole?.role === 'superadmin'
                        ? 'linear-gradient(135deg, #d97706 0%, #b45309 100%)'
                        : selectedSubRole?.role === 'writer'
                          ? 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)'
                          : 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                    boxShadow: isLoading
                      ? 'none'
                      : selectedSubRole?.role === 'superadmin'
                        ? '0 6px 20px rgba(217,119,6,0.35)'
                        : selectedSubRole?.role === 'writer'
                          ? '0 6px 20px rgba(124,58,237,0.35)'
                          : '0 6px 20px rgba(37,99,235,0.35)',
                  }}
                  onMouseEnter={(e) => {
                    if (!isLoading) {
                      (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)';
                      (e.currentTarget as HTMLElement).style.boxShadow = '0 10px 28px rgba(37,99,235,0.45)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.transform = 'translateY(0)';
                    (e.currentTarget as HTMLElement).style.boxShadow = '0 6px 20px rgba(37,99,235,0.35)';
                  }}
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Logging in...
                    </>
                  ) : 'Login'}
                </button>
              </form>
            )}



            {/* ══════════════════════════════════════════
              STEP 3a — Forgot Password (Request OTP)
          ══════════════════════════════════════════ */}
            {step === 'forgotPassword' && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="Enter your account email"
                    className="w-full rounded-xl px-4 py-3 text-sm text-slate-800 placeholder-slate-400 outline-none border border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl text-white font-bold text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isLoading ? 'Sending Verification Code...' : 'Send Reset OTP'}
                </button>
              </form>
            )}

            {/* ══════════════════════════════════════════
              STEP 3b — Reset Password (Verify OTP + New Password)
          ══════════════════════════════════════════ */}
            {step === 'resetPassword' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Verification Code (OTP)</label>
                  <input
                    type="text"
                    required
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="w-full rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none border border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none border border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Confirm New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 outline-none border border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl text-white font-bold text-sm bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isLoading ? 'Updating Password...' : 'Reset Password'}
                </button>
              </form>
            )}

            {/* 1-Click Quick Demo Pill Bar */}
            <div className="mt-6 pt-4 border-t border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
                ⚡ 1-Click Fast Access Credentials
              </p>
              <div className="flex flex-wrap gap-1.5 justify-center">
                {QUICK_ROLES.map((r) => (
                  <button
                    key={r.email}
                    type="button"
                    onClick={() => handleQuickRole(r)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all cursor-pointer border border-slate-200 hover:border-slate-300 active:scale-95"
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Footer */}
            <p className="text-center text-[11px] text-slate-400 mt-4">
              © 2026 Babel Global Inc. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

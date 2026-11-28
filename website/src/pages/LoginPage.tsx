import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  Shield,
  UserCheck,
  Building2,
  Download,
  Eye,
  EyeOff,
  Lock,
  Mail,
  KeyRound,
  CheckCircle2,
  Cpu,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { InstallGuideModal } from '../components/InstallPromptModal';

type AuthTab = 'admin' | 'staff' | 'register';

export function LoginPage() {
  const { loginAdmin, loginStaff, registerCompany, toast } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('admin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);

  // Admin fields
  const [emailOrCode, setEmailOrCode] = useState('');
  const [password, setPassword] = useState('');

  // Staff fields
  const [companyCode, setCompanyCode] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [pin, setPin] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regCode, setRegCode] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regIndustry, setRegIndustry] = useState('Discrete Manufacturing');

  const { isInstalled, isIos, guideOpen, setGuideOpen, triggerInstall } = usePwaInstall();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'admin') {
        await loginAdmin(emailOrCode, password);
      } else if (tab === 'staff') {
        await loginStaff(companyCode, employeeCode, pin);
      } else {
        await registerCompany({
          name: regName,
          company_code: regCode,
          email: regEmail,
          password: regPassword,
          industry: regIndustry,
        });
      }
      toast('Signed in successfully', 'success');
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-4 sm:p-6">
      {/* Ambient Background Glows */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.12),transparent_55%)]" />

      <div className="relative z-10 mx-auto grid w-full max-w-5xl items-center gap-8 lg:grid-cols-12">
        {/* Left Brand Showcase (Desktop) */}
        <div className="hidden space-y-6 pr-4 lg:col-span-6 lg:block">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-semibold text-blue-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Cloud ERP • Multi-Tenant Operations
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-xl shadow-blue-600/30">
              <Factory className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-white">Manufacturing ERP</h1>
              <p className="text-sm text-slate-400">Smart Shop-Floor & Supply Chain Control</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-slate-300">
            Unify production orders, real-time machine fleets, bill of materials, quality inspections,
            dispatch, and workforce attendance in one secure workspace.
          </p>

          <div className="space-y-3 pt-2">
            {[
              {
                icon: <Cpu className="h-4 w-4 text-blue-400" />,
                title: 'Live Floor & Machine Telemetry',
                desc: 'Track shift output, machine status, and breakdowns in real time.',
              },
              {
                icon: <Layers className="h-4 w-4 text-emerald-400" />,
                title: 'Automated BOM & Inventory Sync',
                desc: 'Auto-deduct raw materials on output and finished goods on dispatch.',
              },
              {
                icon: <ShieldCheck className="h-4 w-4 text-indigo-400" />,
                title: 'Role-Based Access & Quality Gates',
                desc: 'Pre-production QC locks, custom staff PINs, and full audit history.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="flex items-start gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5 backdrop-blur-sm"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-800">
                  {feat.icon}
                </div>
                <div>
                  <div className="text-sm font-bold text-white">{feat.title}</div>
                  <div className="text-xs text-slate-400">{feat.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="mx-auto w-full max-w-md lg:col-span-6">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-600/30">
              <Factory className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">Manufacturing ERP</h1>
              <p className="text-xs text-slate-400">Web Operations Portal</p>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-800/90 bg-slate-900/85 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-7">
            <div className="mb-5">
              <h2 className="text-lg font-bold text-white">
                {tab === 'admin'
                  ? 'Admin Sign In'
                  : tab === 'staff'
                  ? 'Staff PIN Sign In'
                  : 'Register Your Factory'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {tab === 'admin'
                  ? 'Access your company dashboard and operations'
                  : tab === 'staff'
                  ? 'Sign in with your employee code and 4-digit PIN'
                  : 'Create a tenant workspace with a 7-day free trial'}
              </p>
            </div>

            <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slate-950/90 p-1">
              {[
                { id: 'admin' as AuthTab, label: 'Admin', icon: <Shield className="h-3.5 w-3.5" /> },
                { id: 'staff' as AuthTab, label: 'Staff', icon: <UserCheck className="h-3.5 w-3.5" /> },
                { id: 'register' as AuthTab, label: 'Register', icon: <Building2 className="h-3.5 w-3.5" /> },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                    tab === t.id
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'admin' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                      Company Code or Admin Email
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        value={emailOrCode}
                        onChange={(e) => setEmailOrCode(e.target.value)}
                        placeholder="e.g. GOOGLE or admin@company.com"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Password</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        type={showPass ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-[11px] font-medium text-slate-500">Quick Demo:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailOrCode('GOOGLE');
                        setPassword('123456');
                      }}
                      className="rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-blue-500/50 hover:text-white"
                    >
                      GOOGLE
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailOrCode('APEX01');
                        setPassword('admin123');
                      }}
                      className="rounded-lg border border-slate-700/80 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-blue-500/50 hover:text-white"
                    >
                      APEX01
                    </button>
                  </div>
                </>
              )}

              {tab === 'staff' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Company Code</label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        value={companyCode}
                        onChange={(e) => setCompanyCode(e.target.value)}
                        placeholder="e.g. APEX01"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Employee Code</label>
                    <div className="relative">
                      <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        value={employeeCode}
                        onChange={(e) => setEmployeeCode(e.target.value)}
                        placeholder="e.g. EMP-001"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Login PIN</label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        type={showPass ? 'text' : 'password'}
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        placeholder="Enter 4-digit PIN"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {tab === 'register' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Company Name</label>
                    <input
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Acme Precision Pvt Ltd"
                      className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">Company Code</label>
                      <input
                        required
                        value={regCode}
                        onChange={(e) => setRegCode(e.target.value.toUpperCase())}
                        placeholder="ACME01"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-300">Industry</label>
                      <input
                        value={regIndustry}
                        onChange={(e) => setRegIndustry(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Admin Email</label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="admin@company.com"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">Admin Password</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        required
                        type={showPass ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Create password"
                        className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                disabled={loading}
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-60"
              >
                {loading
                  ? 'Signing in...'
                  : tab === 'register'
                  ? 'Create Company & Start 7-Day Trial'
                  : 'Sign In to Workspace'}
              </button>
            </form>

            {!isInstalled && (
              <button
                type="button"
                onClick={triggerInstall}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/60 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                <Download className="h-4 w-4 text-blue-400" />
                Download / Install Web App
              </button>
            )}

            <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-slate-800/80 pt-4 text-[11px] text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              <span>Secure Cloud Sync • Multi-Tenant Isolated</span>
            </div>
          </div>
        </div>
      </div>

      <InstallGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} isIos={isIos} />
    </div>
  );
}

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Factory, Server, Shield, UserCheck, Building2, Download } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, getApiBaseUrl, PRESET_API_URLS, setApiBaseUrl } from '../api/client';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { InstallGuideModal } from '../components/InstallPromptModal';
import { Modal } from '../components/ui';

type AuthTab = 'admin' | 'staff' | 'register';

export function LoginPage() {
  const { loginAdmin, loginStaff, registerCompany, toast } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AuthTab>('admin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Admin fields
  const [emailOrCode, setEmailOrCode] = useState('GOOGLE');
  const [password, setPassword] = useState('123456');

  // Staff fields
  const [companyCode, setCompanyCode] = useState('APEX01');
  const [employeeCode, setEmployeeCode] = useState('EMP-001');
  const [pin, setPin] = useState('1234');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regCode, setRegCode] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regIndustry, setRegIndustry] = useState('Discrete Manufacturing');

  // Server settings modal
  const [serverOpen, setServerOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [pingResult, setPingResult] = useState<string | null>(null);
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

  const handlePing = async (url: string) => {
    setApiBaseUrl(url);
    setApiUrl(url);
    setPingResult('Pinging /health...');
    const t0 = performance.now();
    try {
      const res = await api.getHealth();
      setPingResult(`OK (${Math.round(performance.now() - t0)}ms) • Mongo: ${res.mongo || 'connected'}`);
    } catch (err: any) {
      setPingResult(`Error: ${err.message}`);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
              <Factory className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Manufacturing ERP</h1>
              <p className="text-xs text-slate-400">Web Operations Portal</p>
            </div>
          </div>
          <button
            onClick={() => setServerOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            <Server className="h-3.5 w-3.5 text-emerald-400" />
            API
          </button>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl backdrop-blur">
          <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1">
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
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                  tab === t.id ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'admin' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Company Code or Admin Email
                  </label>
                  <input
                    required
                    value={emailOrCode}
                    onChange={(e) => setEmailOrCode(e.target.value)}
                    placeholder="GOOGLE or admin@company.com"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Password</label>
                  <input
                    required
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOrCode('GOOGLE');
                      setPassword('123456');
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    Demo: GOOGLE
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOrCode('APEX01');
                      setPassword('admin123');
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    Demo: APEX01
                  </button>
                </div>
              </>
            )}

            {tab === 'staff' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Company Code</label>
                  <input
                    required
                    value={companyCode}
                    onChange={(e) => setCompanyCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Employee Code</label>
                  <input
                    required
                    value={employeeCode}
                    onChange={(e) => setEmployeeCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">PIN</label>
                  <input
                    required
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
              </>
            )}

            {tab === 'register' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Company Name</label>
                  <input
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Acme Precision Pvt Ltd"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">Company Code</label>
                    <input
                      required
                      value={regCode}
                      onChange={(e) => setRegCode(e.target.value.toUpperCase())}
                      placeholder="ACME01"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">Industry</label>
                    <input
                      value={regIndustry}
                      onChange={(e) => setRegIndustry(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Admin Email</label>
                  <input
                    required
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">Admin Password</label>
                  <input
                    required
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                </div>
              </>
            )}

            <button
              disabled={loading}
              type="submit"
              className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-700 disabled:opacity-60"
            >
              {loading
                ? 'Connecting...'
                : tab === 'register'
                ? 'Create Company & Start 7-Day Trial'
                : 'Sign In to Web ERP'}
            </button>
          </form>

          {!isInstalled && (
            <button
              type="button"
              onClick={triggerInstall}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-4 w-4 text-blue-400" />
              Download / Install Web App
            </button>
          )}
        </div>
      </div>

      <InstallGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} isIos={isIos} />

      <Modal open={serverOpen} title="Backend API Endpoint" onClose={() => setServerOpen(false)}>
        <div className="space-y-3">
          {PRESET_API_URLS.map((p) => (
            <button
              key={p.url}
              onClick={() => handlePing(p.url)}
              className={`flex w-full flex-col rounded-xl border p-3 text-left text-sm ${
                apiUrl === p.url ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <span className="font-semibold text-slate-900 dark:text-white">{p.label}</span>
              <span className="text-xs text-slate-500">{p.url}</span>
            </button>
          ))}
          <div className="flex gap-2 pt-2">
            <input
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              onClick={() => handlePing(apiUrl)}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Test
            </button>
          </div>
          {pingResult && <div className="text-xs font-medium text-slate-600 dark:text-slate-300">{pingResult}</div>}
        </div>
      </Modal>
    </div>
  );
}


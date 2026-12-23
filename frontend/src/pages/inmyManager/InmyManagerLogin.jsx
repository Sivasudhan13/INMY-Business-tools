import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, UserCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function InmyManagerLogin() {
  const { loginInmyManager } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function doLogin(id, pwd) {
    setError('');
    setLoading(true);
    try {
      await loginInmyManager(id, pwd);
      navigate('/inmy-manager/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Back Home
          </Link>
          <span className="rounded-full border border-violet-300 bg-violet-100 px-3 py-0.5 text-[11px] font-bold text-violet-800 shadow-[0_4px_12px_rgba(167,139,250,0.45)]">
            INMY Manager
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-violet-600 p-3 text-white shadow-lg shadow-violet-200">
            <UserCog className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">INMY Manager Portal</h1>
            <p className="text-xs text-slate-500">Manage INMY Staff, Stores, Full Financials &amp; Escalations</p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            doLogin(identifier, password);
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Username or Mobile</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. pavi"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-violet-600 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In as INMY Manager'}
          </button>
        </form>
      </div>
    </div>
  );
}

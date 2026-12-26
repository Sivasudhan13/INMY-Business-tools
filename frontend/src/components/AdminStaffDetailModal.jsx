import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, UserCheck, X, XCircle } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/exportUtils';

export default function AdminStaffDetailModal({ staff, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!staff?._id) return;
    setLoading(true);
    apiRequest(`/ops/admin/staff-analytics/${staff._id}`, { role: 'admin' })
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [staff?._id]);

  if (!staff) return null;

  const photoSrc = resolveMediaUrl(data?.staff?.photoUrl || staff.photoUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="my-6 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 overflow-hidden rounded-full border-2 border-indigo-400 bg-slate-100 flex items-center justify-center shrink-0">
              {photoSrc ? (
                <img src={photoSrc} alt={staff.name} className="h-full w-full object-cover" />
              ) : (
                <UserCheck className="h-7 w-7 text-slate-400" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900">{staff.name}</h2>
                {!loading && data && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      data.presentToday
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {data.presentToday ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Today: {data.presentToday ? 'Present' : 'Absent'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                @{staff.username} • {staff.mobile} {staff.email ? `• ${staff.email}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Loading staff analytics &amp; activity...
          </div>
        ) : !data ? (
          <div className="py-8 text-center text-sm text-rose-600">
            Could not load staff details.
          </div>
        ) : (
          <>
            {/* Analytics KPIs */}
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Shops Registered</div>
                <div className="mt-1 text-xl font-extrabold text-slate-900">
                  {data.shops?.length || 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Follow-ups (Called/Total)</div>
                <div className="mt-1 text-xl font-extrabold text-indigo-700">
                  {data.followupStats?.called || 0} / {data.followupStats?.total || 0}
                </div>
                <div className="text-[10px] text-emerald-700 font-bold">
                  Converted: {data.followupStats?.converted || 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Completed Projects</div>
                <div className="mt-1 text-xl font-extrabold text-orange-600">
                  {data.completedProjects?.length || 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[11px] font-semibold text-slate-500">Total Paid Out</div>
                <div className="mt-1 text-xl font-extrabold text-emerald-700">
                  {formatCurrency(data.payoutsSummary?.totalPaidOut || 0, '₹')}
                </div>
              </div>
            </div>

            {/* Completed Websites / Orders with Clickable Link + Default Admin ID/Pass */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Completed Websites &amp; Product Orders
              </h3>
              {(data.completedProjects || []).length === 0 ? (
                <div className="rounded-xl border border-slate-200 p-4 text-xs text-slate-500">
                  No completed product/website orders recorded by this staff yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.completedProjects.map((proj) => (
                    <div
                      key={proj._id}
                      className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900">
                          {proj.businessName} ({proj.clientName})
                        </span>
                        {proj.projectUrl && (
                          <a
                            href={
                              proj.projectUrl.startsWith('http')
                                ? proj.projectUrl
                                : `https://${proj.projectUrl}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-orange-600 px-2.5 py-1 font-bold text-white hover:bg-orange-700"
                          >
                            <ExternalLink className="h-3 w-3" /> Open Website
                          </a>
                        )}
                      </div>
                      <div className="text-slate-600">
                        Invoice: {proj.invoiceNumber} • Total: ₹{Number(proj.totalAmount || 0).toFixed(2)}
                      </div>
                      {(proj.defaultAdminId || proj.defaultAdminPassword) && (
                        <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-800 border border-slate-200">
                          Default Admin ID: <strong>{proj.defaultAdminId || '-'}</strong> • Password:{' '}
                          <strong>{proj.defaultAdminPassword || '-'}</strong>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Attendance Logs */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">Recent Attendance (24h Logins)</h3>
              <div className="flex flex-wrap gap-2">
                {(data.attendanceLogs || []).slice(0, 10).map((log) => (
                  <span
                    key={log._id}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
                  >
                    {log.dateKey} ({formatDateTime(log.loginAt)})
                  </span>
                ))}
                {(data.attendanceLogs || []).length === 0 && (
                  <span className="text-xs text-slate-500">No login attendance recorded yet.</span>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

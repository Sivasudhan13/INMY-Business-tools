import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Clock } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/exportUtils';

export default function InmyStaffTasksAndAlerts() {
  const [tasks, setTasks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [tRes, nRes] = await Promise.all([
        apiRequest('/inmy-staff/tasks', { role: 'inmy_staff' }),
        apiRequest('/inmy-staff/notifications', { role: 'inmy_staff' }),
      ]);
      setTasks(tRes.tasks || []);
      setNotifications(nRes.notifications || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function updateStatus(id, status) {
    await apiRequest(`/inmy-staff/tasks/${id}/status`, {
      method: 'PATCH',
      role: 'inmy_staff',
      body: { status },
    });
    await load();
  }

  if (loading) return <div className="text-sm text-slate-500">Loading tasks &amp; alerts...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Tasks &amp; Manager Notifications</h1>
        <p className="text-sm text-slate-500">Tasks assigned by your INMY Manager and important updates</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Clock className="h-4 w-4 text-orange-600" />
          <span>Assigned Tasks ({tasks.length})</span>
        </div>
        {tasks.length === 0 ? (
          <p className="text-xs text-slate-500">No tasks assigned yet.</p>
        ) : (
          <div className="space-y-2.5">
            {tasks.map((t) => (
              <div key={t._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{t.title}</div>
                  {t.description && <div className="text-slate-600 mt-0.5">{t.description}</div>}
                  <div className="text-slate-400 mt-1">
                    From: {t.assignedByManagerId?.name || 'Manager'} • Priority: {t.priority}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {t.status !== 'COMPLETED' && (
                    <>
                      {t.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(t._id, 'IN_PROGRESS')}
                          className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-white"
                        >
                          Start
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => updateStatus(t._id, 'COMPLETED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                      </button>
                    </>
                  )}
                  {t.status === 'COMPLETED' && (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 font-bold text-emerald-700">Completed</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Bell className="h-4 w-4 text-violet-600" />
          <span>Notifications ({notifications.length})</span>
        </div>
        {notifications.length === 0 ? (
          <p className="text-xs text-slate-500">No notifications yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {notifications.map((n) => (
              <div key={n._id} className="rounded-xl bg-violet-50/50 border border-violet-100 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{n.title}</span>
                  <span className="text-slate-500">{formatDateTime(n.createdAt)}</span>
                </div>
                <div className="mt-1 text-slate-700">{n.message}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

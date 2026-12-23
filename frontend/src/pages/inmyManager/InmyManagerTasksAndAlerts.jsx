import { useEffect, useState } from 'react';
import { Bell, CheckSquare, Plus, Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { BUSINESS_CATALOG_55 } from '../../lib/businessCatalog55';
import { formatDateTime } from '../../lib/exportUtils';

export default function InmyManagerTasksAndAlerts() {
  const [staffList, setStaffList] = useState([]);
  const [stores, setStores] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [msg, setMsg] = useState('');

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    assignedToStaffId: '',
    priority: 'MEDIUM',
    dueDate: '',
  });

  const [notifForm, setNotifForm] = useState({
    title: '',
    message: '',
    targetType: 'ALL_STAFF',
    targetStaffId: '',
    targetBusinessCategory: 'restaurant',
    targetPartnerId: '',
  });

  async function load() {
    const [stRes, shRes, tRes, nRes] = await Promise.all([
      apiRequest('/inmy-manager/staff', { role: 'inmy_manager' }),
      apiRequest('/inmy-manager/stores', { role: 'inmy_manager' }),
      apiRequest('/inmy-manager/tasks', { role: 'inmy_manager' }),
      apiRequest('/inmy-manager/notifications', { role: 'inmy_manager' }),
    ]);
    setStaffList(stRes.staff || []);
    setStores(shRes.stores || []);
    setTasks(tRes.tasks || []);
    setNotifications(nRes.notifications || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAssignTask(e) {
    e.preventDefault();
    setMsg('');
    await apiRequest('/inmy-manager/tasks', {
      method: 'POST',
      role: 'inmy_manager',
      body: taskForm,
    });
    setTaskForm({ title: '', description: '', assignedToStaffId: '', priority: 'MEDIUM', dueDate: '' });
    setMsg('Task assigned to INMY Staff!');
    await load();
  }

  async function handleDeleteTask(id) {
    await apiRequest(`/inmy-manager/tasks/${id}`, { method: 'DELETE', role: 'inmy_manager' });
    await load();
  }

  async function handleSendNotif(e) {
    e.preventDefault();
    setMsg('');
    await apiRequest('/inmy-manager/notifications', {
      method: 'POST',
      role: 'inmy_manager',
      body: notifForm,
    });
    setNotifForm({ ...notifForm, title: '', message: '' });
    setMsg('Notification sent!');
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Task Assignment &amp; Notifications</h1>
        <p className="text-sm text-slate-500">Assign tasks to INMY Staff and send targeted alerts to Staff or Store Categories</p>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">{msg}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Assign Task */}
        <form onSubmit={handleAssignTask} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CheckSquare className="h-4 w-4 text-violet-600" />
            <span>Assign Task to INMY Staff</span>
          </div>
          <select
            required
            value={taskForm.assignedToStaffId}
            onChange={(e) => setTaskForm({ ...taskForm, assignedToStaffId: e.target.value })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select INMY Staff *</option>
            {staffList.map((st) => (
              <option key={st._id} value={st._id}>{st.name} (@{st.username})</option>
            ))}
          </select>
          <input
            required
            placeholder="Task Title *"
            value={taskForm.title}
            onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Task Details"
            value={taskForm.description}
            onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={taskForm.priority}
              onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="LOW">Low Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="HIGH">High Priority</option>
            </select>
            <input
              type="date"
              value={taskForm.dueDate}
              onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white">
            <Plus className="h-4 w-4" /> Assign Task
          </button>
        </form>

        {/* Send Notification */}
        <form onSubmit={handleSendNotif} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Bell className="h-4 w-4 text-orange-600" />
            <span>Send Notification (Staff / Store Categories)</span>
          </div>
          <select
            value={notifForm.targetType}
            onChange={(e) => setNotifForm({ ...notifForm, targetType: e.target.value })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL_STAFF">All INMY Staff</option>
            <option value="SPECIFIC_STAFF">Specific INMY Staff</option>
            <option value="ALL_PARTNERS">All Partner Stores</option>
            <option value="PARTNER_BY_CATEGORY">Stores by Business Category</option>
            <option value="SPECIFIC_PARTNER">Specific Store</option>
          </select>

          {notifForm.targetType === 'SPECIFIC_STAFF' && (
            <select
              required
              value={notifForm.targetStaffId}
              onChange={(e) => setNotifForm({ ...notifForm, targetStaffId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Choose Staff *</option>
              {staffList.map((st) => (
                <option key={st._id} value={st._id}>{st.name}</option>
              ))}
            </select>
          )}

          {notifForm.targetType === 'PARTNER_BY_CATEGORY' && (
            <select
              required
              value={notifForm.targetBusinessCategory}
              onChange={(e) => setNotifForm({ ...notifForm, targetBusinessCategory: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {BUSINESS_CATALOG_55.map((b) => (
                <option key={b.key} value={b.key}>{b.name}</option>
              ))}
            </select>
          )}

          {notifForm.targetType === 'SPECIFIC_PARTNER' && (
            <select
              required
              value={notifForm.targetPartnerId}
              onChange={(e) => setNotifForm({ ...notifForm, targetPartnerId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Choose Store *</option>
              {stores.map((s) => (
                <option key={s._id} value={s._id}>{s.restaurantName} ({s.businessType})</option>
              ))}
            </select>
          )}

          <input
            required
            placeholder="Notification Title *"
            value={notifForm.title}
            onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={2}
            placeholder="Message *"
            value={notifForm.message}
            onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white">
            <Send className="h-4 w-4" /> Send Notification
          </button>
        </form>
      </div>

      {/* Assigned Tasks List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Assigned Tasks ({tasks.length})</h2>
        <div className="space-y-2 text-xs">
          {tasks.map((t) => (
            <div key={t._id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <div className="font-bold text-slate-900">{t.title} <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{t.priority}</span></div>
                <div className="text-slate-500">Assigned to: {t.assignedToStaffId?.name || '-'} • {t.description}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 font-bold ${t.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                  {t.status}
                </span>
                <button type="button" onClick={() => handleDeleteTask(t._id)} className="text-slate-400 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sent Notifications */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Sent Notifications ({notifications.length})</h2>
        <div className="space-y-2 text-xs">
          {notifications.map((n) => (
            <div key={n._id} className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{n.title}</span>
                <span className="text-slate-500">{n.targetType} {n.targetBusinessCategory ? `(${n.targetBusinessCategory})` : ''} • {formatDateTime(n.createdAt)}</span>
              </div>
              <div className="mt-1 text-slate-600">{n.message}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

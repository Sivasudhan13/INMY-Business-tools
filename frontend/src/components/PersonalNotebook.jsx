import { useEffect, useState } from 'react';
import { Check, Pencil, Pin, PinOff, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { apiRequest } from '../lib/api';

const NOTE_COLORS = [
  {
    key: 'yellow',
    label: 'Butter Yellow',
    card: 'bg-amber-100 border-amber-300 text-amber-950 shadow-amber-200/70',
    dot: 'bg-amber-300 border-amber-500',
    pin: 'bg-rose-500 text-white shadow-rose-400/60',
  },
  {
    key: 'mint',
    label: 'Mint Green',
    card: 'bg-emerald-100 border-emerald-300 text-emerald-950 shadow-emerald-200/70',
    dot: 'bg-emerald-300 border-emerald-500',
    pin: 'bg-emerald-600 text-white shadow-emerald-400/60',
  },
  {
    key: 'sky',
    label: 'Sky Blue',
    card: 'bg-sky-100 border-sky-300 text-sky-950 shadow-sky-200/70',
    dot: 'bg-sky-300 border-sky-500',
    pin: 'bg-blue-600 text-white shadow-blue-400/60',
  },
  {
    key: 'lavender',
    label: 'Lavender',
    card: 'bg-violet-100 border-violet-300 text-violet-950 shadow-violet-200/70',
    dot: 'bg-violet-300 border-violet-500',
    pin: 'bg-violet-600 text-white shadow-violet-400/60',
  },
  {
    key: 'peach',
    label: 'Peach',
    card: 'bg-orange-100 border-orange-300 text-orange-950 shadow-orange-200/70',
    dot: 'bg-orange-300 border-orange-500',
    pin: 'bg-orange-600 text-white shadow-orange-400/60',
  },
  {
    key: 'rose',
    label: 'Coral Rose',
    card: 'bg-rose-100 border-rose-300 text-rose-950 shadow-rose-200/70',
    dot: 'bg-rose-300 border-rose-500',
    pin: 'bg-pink-600 text-white shadow-pink-400/60',
  },
];

const COLOR_MAP = Object.fromEntries(NOTE_COLORS.map((c) => [c.key, c]));

export default function PersonalNotebook({ role = 'partner' }) {
  const [notes, setNotes] = useState([]);
  const [noteDate, setNoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState('yellow');
  const [isPinned, setIsPinned] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', content: '', color: 'yellow', noteDate: '' });

  async function load() {
    setLoading(true);
    try {
      const res = await apiRequest('/notes', { role });
      setNotes(res.notes || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [role]);

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await apiRequest('/notes', {
        method: 'POST',
        role,
        body: { noteDate, title, content, color, isPinned },
      });
      setTitle('');
      setContent('');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(note) {
    await apiRequest(`/notes/${note._id}`, {
      method: 'PUT',
      role,
      body: { isPinned: !note.isPinned },
    });
    await load();
  }

  function startEdit(note) {
    setEditingId(note._id);
    setEditForm({
      title: note.title,
      content: note.content || '',
      color: note.color || 'yellow',
      noteDate: note.noteDate || new Date().toISOString().slice(0, 10),
    });
  }

  async function saveEdit(id) {
    await apiRequest(`/notes/${id}`, {
      method: 'PUT',
      role,
      body: editForm,
    });
    setEditingId(null);
    await load();
  }

  async function handleDelete(id) {
    await apiRequest(`/notes/${id}`, { method: 'DELETE', role });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-amber-100 p-3 text-amber-700 shadow-sm">
          <StickyNote className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sticky Notes &amp; Daily Board</h1>
          <p className="text-xs text-slate-500">
            Pin colorful sticky notes to your board — edit, pin/unpin, or delete anytime (private to your account).
          </p>
        </div>
      </div>

      {/* Create Sticky Note */}
      <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Date</label>
            <input
              type="date"
              required
              value={noteDate}
              onChange={(e) => setNoteDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Sticky Note Title *</label>
            <input
              required
              placeholder="e.g. Call supplier for stock / Follow up pending bills"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <textarea
          rows={2}
          placeholder="Write your note details..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Color:</span>
            {NOTE_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                title={c.label}
                onClick={() => setColor(c.key)}
                className={`h-6 w-6 rounded-full border-2 transition-transform ${c.dot} ${
                  color === c.key ? 'scale-125 ring-2 ring-slate-900 ring-offset-1' : 'hover:scale-110'
                }`}
              />
            ))}
            <label className="ml-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Pin className="h-3.5 w-3.5 text-rose-500" /> Pin immediately
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition"
          >
            <Plus className="h-4 w-4" /> {saving ? 'Pinning...' : 'Pin Sticky Note'}
          </button>
        </div>
      </form>

      {/* Sticky Notes Corkboard */}
      {loading ? (
        <div className="text-sm text-slate-500">Loading sticky notes...</div>
      ) : notes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No sticky notes pinned yet. Create your first colorful sticky note above!
        </div>
      ) : (
        <div className="grid gap-6 pt-3 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((n, idx) => {
            const theme = COLOR_MAP[n.color] || COLOR_MAP.yellow;
            const tilt = idx % 2 === 0 ? '-rotate-1' : 'rotate-1';
            const isEditing = editingId === n._id;

            return (
              <div
                key={n._id}
                className={`animate-sticky-pop relative rounded-2xl border-2 p-5 shadow-lg transition-all duration-300 hover:rotate-0 hover:-translate-y-1.5 hover:shadow-xl ${theme.card} ${tilt}`}
              >
                {/* Animated Push-Pin */}
                {n.isPinned && (
                  <div
                    className={`animate-pin-drop absolute -top-3.5 left-1/2 -translate-x-1/2 flex h-7 w-7 items-center justify-center rounded-full shadow-md ${theme.pin}`}
                    title="Pinned Note"
                  >
                    <Pin className="h-3.5 w-3.5 rotate-45" />
                  </div>
                )}

                {isEditing ? (
                  <div className="space-y-2.5 pt-2">
                    <input
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white/80 px-2.5 py-1.5 text-sm font-bold text-slate-900"
                    />
                    <textarea
                      rows={3}
                      value={editForm.content}
                      onChange={(e) => setEditForm({ ...editForm, content: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white/80 px-2.5 py-1.5 text-xs text-slate-800"
                    />
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex gap-1.5">
                        {NOTE_COLORS.map((c) => (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => setEditForm({ ...editForm, color: c.key })}
                            className={`h-4 w-4 rounded-full border ${c.dot} ${
                              editForm.color === c.key ? 'ring-2 ring-slate-900' : ''
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => saveEdit(n._id)}
                          className="rounded-lg bg-slate-900 p-1.5 text-white"
                          title="Save"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-white/70 p-1.5 text-slate-700"
                          title="Cancel"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <span className="rounded-md bg-white/60 px-2 py-0.5 text-[10px] font-bold tracking-wide">
                        {n.noteDate}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => togglePin(n)}
                          title={n.isPinned ? 'Unpin' : 'Pin Note'}
                          className="rounded-lg p-1 hover:bg-black/10 transition"
                        >
                          {n.isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(n)}
                          title="Edit Note"
                          className="rounded-lg p-1 hover:bg-black/10 transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(n._id)}
                          title="Delete Note"
                          className="rounded-lg p-1 hover:bg-rose-500/20 hover:text-rose-700 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <h3 className="mt-2.5 text-base font-extrabold leading-snug">{n.title}</h3>
                    {n.content && (
                      <p className="mt-2 text-xs leading-relaxed opacity-90 whitespace-pre-line">
                        {n.content}
                      </p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

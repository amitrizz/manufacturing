import React, { useEffect, useState } from 'react';
import { Plus, CheckCircle2, Clock } from 'lucide-react';
import { api, itemId, uid } from '../api/client';
import { useApp } from '../context/AppContext';
import { EmptyState, LoadingState, Modal, PageHeader, StatusBadge, formatDateTime } from '../components/ui';
import type { ActivityItem } from '../types/erp';

export function TasksPage() {
  const { toast } = useApp();
  const [tab, setTab] = useState<'tasks' | 'history'>('tasks');
  const [tasks, setTasks] = useState<any[]>([]);
  const [history, setHistory] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Production');
  const [priority, setPriority] = useState('MEDIUM');
  const [description, setDescription] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [taskList, actList] = await Promise.all([
        api.getCollection('tasks', { limit: 100 }).catch(() => []),
        api.getCollection<ActivityItem>('activity_history', { limit: 150 }).catch(() => []),
      ]);
      setTasks(taskList);
      setHistory(actList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollectionItem('tasks', {
        id: uid('task'),
        title,
        category,
        priority,
        description,
        status: 'OPEN',
        created_at: Date.now(),
      });
      toast('Task created', 'success');
      setCreateOpen(false);
      setTitle('');
      setDescription('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const toggleTask = async (t: any) => {
    const next = t.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED';
    try {
      await api.updateCollectionItem('tasks', itemId(t), { status: next, updated_at: Date.now() });
      toast(`Task marked ${next}`, 'success');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const filteredTasks = tasks.filter((t) =>
    `${t.title || ''} ${t.category || ''} ${t.description || ''}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredHistory = history.filter((h) =>
    `${h.title || ''} ${h.event_type || ''} ${h.description || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="Tasks & Activity History"
        subtitle="Manage floor action items and inspect full audit history"
        actions={
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> New Task
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={() => setTab('tasks')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              tab === 'tasks' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Action Tasks ({tasks.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              tab === 'history' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Activity Log ({history.length})
          </button>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter tasks or logs..."
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm sm:w-72 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>

      {loading ? (
        <LoadingState />
      ) : tab === 'tasks' ? (
        filteredTasks.length === 0 ? (
          <EmptyState title="No tasks found" description="Create a task to assign floor follow-ups." />
        ) : (
          <div className="space-y-3">
            {filteredTasks.map((t) => (
              <div
                key={itemId(t)}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start gap-3">
                  <button onClick={() => toggleTask(t)} className="mt-0.5 text-blue-600 hover:text-blue-700">
                    <CheckCircle2
                      className={`h-5 w-5 ${t.status === 'COMPLETED' ? 'text-emerald-600' : 'text-slate-300'}`}
                    />
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold ${
                          t.status === 'COMPLETED' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {t.title}
                      </span>
                      <StatusBadge status={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                    {t.description && <p className="mt-1 text-xs text-slate-500">{t.description}</p>}
                  </div>
                </div>
                <span className="text-xs text-slate-400">{formatDateTime(t.created_at)}</span>
              </div>
            ))}
          </div>
        )
      ) : filteredHistory.length === 0 ? (
        <EmptyState title="No activity history" />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHistory.map((h) => (
                <tr key={itemId(h) || `${h.title}-${h.created_at}`}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{h.title}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{h.description || '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={h.event_type} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {formatDateTime(h.created_at)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Create Operational Task" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option>Production</option>
                <option>Machines</option>
                <option>Materials</option>
                <option>Maintenance</option>
                <option>Quality</option>
                <option>Dispatch</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option>LOW</option>
                <option>MEDIUM</option>
                <option>HIGH</option>
                <option>CRITICAL</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
            Save Task
          </button>
        </form>
      </Modal>
    </div>
  );
}


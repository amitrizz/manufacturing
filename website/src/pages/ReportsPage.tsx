import React, { useEffect, useState } from 'react';
import { Download, Eye, Database } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { LoadingState, Modal, PageHeader, downloadCsv } from '../components/ui';

const REPORT_DEFS = [
  { key: 'production_orders', title: 'Production Orders Report', desc: 'Work orders, targets, produced & rejection counts' },
  { key: 'production_entries', title: 'Daily Output Entries', desc: 'Shift-wise machine output logs' },
  { key: 'machines', title: 'Machines Fleet Status', desc: 'Machine status, type, and assigned operators' },
  { key: 'materials', title: 'Raw Materials Inventory', desc: 'Current stock vs minimum reorder thresholds' },
  { key: 'finished_goods', title: 'Finished Goods Stock', desc: 'Warehouse ready-to-ship inventory' },
  { key: 'quality_inspections', title: 'Quality Inspections', desc: 'Pass/fail inspection audit logs' },
  { key: 'maintenance_orders', title: 'Maintenance & Breakdowns', desc: 'Preventive and breakdown repair tickets' },
  { key: 'dispatch_orders', title: 'Dispatch & Delivery', desc: 'Customer challans and fulfillment status' },
  { key: 'staff_attendance', title: 'Staff Attendance', desc: 'Daily workforce attendance logs' },
];

export function ReportsPage() {
  const { toast } = useApp();
  const [datasets, setDatasets] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const results = await Promise.all(
          REPORT_DEFS.map(async (r) => {
            const rows = await api.getCollection(r.key, { limit: 200 }).catch(() => []);
            return [r.key, rows] as const;
          })
        );
        setDatasets(Object.fromEntries(results));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const exportFullBackup = async () => {
    try {
      const dump = await api.getAllDatabase();
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `manufacturing-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Full JSON backup downloaded', 'success');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const previewRows = previewKey ? datasets[previewKey] || [] : [];
  const previewCols = previewRows.length
    ? Object.keys(previewRows[0]).filter((k) => k !== '_id' && typeof previewRows[0][k] !== 'object').slice(0, 6)
    : [];

  return (
    <div>
      <PageHeader
        title="Reports Center & Data Export"
        subtitle="Preview live collections, export CSV reports, and download full JSON backups"
        actions={
          <button
            onClick={exportFullBackup}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700"
          >
            <Database className="h-4 w-4" /> Full JSON Backup
          </button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {REPORT_DEFS.map((r) => {
            const rows = datasets[r.key] || [];
            return (
              <div
                key={r.key}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900 dark:text-white">{r.title}</h3>
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                      {rows.length} rows
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{r.desc}</p>
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setPreviewKey(r.key)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </button>
                  <button
                    disabled={rows.length === 0}
                    onClick={() => downloadCsv(`${r.key}.csv`, rows)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(previewKey)}
        title={`Preview: ${REPORT_DEFS.find((r) => r.key === previewKey)?.title || ''}`}
        onClose={() => setPreviewKey(null)}
        maxWidth="max-w-4xl"
      >
        {previewRows.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">No rows available for this report.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  {previewCols.map((c) => (
                    <th key={c} className="px-3 py-2">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {previewRows.slice(0, 30).map((row, idx) => (
                  <tr key={idx}>
                    {previewCols.map((c) => (
                      <td key={c} className="px-3 py-2 text-slate-700 dark:text-slate-300">
                        {String(row[c] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  );
}


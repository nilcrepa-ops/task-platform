import { Check, Copy, Download, FileText } from 'lucide-react'
import { useEffect, useState } from 'react'

import { api } from '../api'
import type { ManagerReportSummary, ReportTaskItem, Section } from '../types'

interface ManagerReportProps {
  sections: Section[]
  onSelectTask: (taskId: number) => void
}

function isoDateOffset(daysAgo: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - daysAgo)
  return date.toISOString().slice(0, 10)
}

function formatMarkdownReport(report: ManagerReportSummary): string {
  const lines: string[] = [
    `# Task Status Report (${report.start_date} to ${report.end_date})`,
    '',
    `- **Completed:** ${report.total_completed}`,
    `- **Active:** ${report.total_active}`,
    `- **Waiting / Blocked:** ${report.total_waiting}`,
    `- **Intake:** ${report.total_intake}`,
    '',
  ]

  const groups: { title: string; items: ReportTaskItem[] }[] = [
    { title: 'Completed in Period', items: report.completed },
    { title: 'Active Work', items: report.active },
    { title: 'Waiting / Blocked', items: report.waiting },
    { title: 'Intake', items: report.intake },
  ]

  for (const group of groups) {
    lines.push(`## ${group.title} (${group.items.length})`)
    if (group.items.length === 0) {
      lines.push('_None_', '')
      continue
    }
    for (const item of group.items) {
      const tags = item.tags.length > 0 ? ` [${item.tags.join(', ')}]` : ''
      lines.push(
        `- **#${item.id} ${item.title}** (${item.priority} · ${item.section_name} · ${item.stage_name})${tags}`,
      )
      for (const note of item.notes_in_range) {
        lines.push(`  - [${note.stage_name_snapshot}] ${note.content}`)
      }
    }
    lines.push('')
  }

  return lines.join('\n')
}

function escapeCsvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function formatCsvReport(report: ManagerReportSummary): string {
  const header = ['Bucket', 'ID', 'Title', 'Priority', 'Section', 'Stage', 'Tags', 'Completed At', 'Notes']
  const rows: string[][] = [header]

  const groups: [string, ReportTaskItem[]][] = [
    ['Completed', report.completed],
    ['Active', report.active],
    ['Waiting', report.waiting],
    ['Intake', report.intake],
  ]

  for (const [bucket, items] of groups) {
    for (const item of items) {
      const notesText = item.notes_in_range
        .map((n) => `[${n.stage_name_snapshot}] ${n.content}`)
        .join(' | ')
      rows.push([
        bucket,
        `#${item.id}`,
        item.title,
        item.priority,
        item.section_name,
        item.stage_name,
        item.tags.join(', '),
        item.completed_at ?? '',
        notesText,
      ])
    }
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n')
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function ManagerReport({ sections, onSelectTask }: ManagerReportProps) {
  const [startDate, setStartDate] = useState(() => isoDateOffset(6))
  const [endDate, setEndDate] = useState(() => isoDateOffset(0))
  const [sectionId, setSectionId] = useState<number | ''>('')
  const [report, setReport] = useState<ManagerReportSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    api
      .getManagerReport({
        start_date: startDate,
        end_date: endDate,
        section_id: sectionId === '' ? undefined : sectionId,
      })
      .then((data) => {
        if (!active) return
        setReport(data)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Failed to load report')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [startDate, endDate, sectionId])

  function applyPreset(days: number) {
    setStartDate(isoDateOffset(days - 1))
    setEndDate(isoDateOffset(0))
  }

  async function handleCopyMarkdown() {
    if (!report) return
    await navigator.clipboard.writeText(formatMarkdownReport(report))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Section</label>
            <select
              value={sectionId}
              onChange={(e) =>
                setSectionId(e.target.value === '' ? '' : Number(e.target.value))
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="">All sections</option>
              {sections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset(7)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              7d
            </button>
            <button
              type="button"
              onClick={() => applyPreset(14)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              14d
            </button>
            <button
              type="button"
              onClick={() => applyPreset(30)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              30d
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!report}
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Markdown'}
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() =>
              report &&
              downloadFile(
                `task-report-${report.start_date}-to-${report.end_date}.md`,
                formatMarkdownReport(report),
                'text/markdown;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileText className="h-3.5 w-3.5" />
            .md
          </button>
          <button
            type="button"
            disabled={!report}
            onClick={() =>
              report &&
              downloadFile(
                `task-report-${report.start_date}-to-${report.end_date}.csv`,
                formatCsvReport(report),
                'text/csv;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            .csv
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !report ? (
        <p className="py-10 text-center text-sm text-slate-400">Generating report...</p>
      ) : (
        report && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <SummaryCard label="Completed" count={report.total_completed} tone="emerald" />
              <SummaryCard label="Active" count={report.total_active} tone="indigo" />
              <SummaryCard label="Waiting" count={report.total_waiting} tone="amber" />
              <SummaryCard label="Intake" count={report.total_intake} tone="slate" />
            </div>

            <div className="space-y-4">
              <ReportBucket
                title="Completed in Period"
                items={report.completed}
                onSelectTask={onSelectTask}
              />
              <ReportBucket
                title="Active Work"
                items={report.active}
                onSelectTask={onSelectTask}
              />
              <ReportBucket
                title="Waiting / Blocked"
                items={report.waiting}
                onSelectTask={onSelectTask}
              />
              <ReportBucket
                title="Intake"
                items={report.intake}
                onSelectTask={onSelectTask}
              />
            </div>
          </>
        )
      )}
    </div>
  )
}

function SummaryCard({
  label,
  count,
  tone,
}: {
  label: string
  count: number
  tone: 'emerald' | 'indigo' | 'amber' | 'slate'
}) {
  const toneStyles = {
    emerald: 'border-emerald-200 bg-emerald-50/60 text-emerald-900',
    indigo: 'border-indigo-200 bg-indigo-50/60 text-indigo-900',
    amber: 'border-amber-200 bg-amber-50/60 text-amber-900',
    slate: 'border-slate-200 bg-white text-slate-900',
  }

  return (
    <div className={`rounded-xl border p-4 shadow-xs ${toneStyles[tone]}`}>
      <p className="text-xs font-medium uppercase tracking-wide opacity-75">{label}</p>
      <p className="mt-1 text-2xl font-bold">{count}</p>
    </div>
  )
}

function ReportBucket({
  title,
  items,
  onSelectTask,
}: {
  title: string
  items: ReportTaskItem[]
  onSelectTask: (taskId: number) => void
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {items.length}
        </span>
      </header>
      {items.length === 0 ? (
        <p className="px-4 py-4 text-xs text-slate-400">No tasks in this category.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTask(item.id)}
                  className="text-left text-sm font-medium text-slate-900 hover:text-indigo-600"
                >
                  <span className="mr-1.5 font-mono text-xs text-slate-400">#{item.id}</span>
                  {item.title}
                </button>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.priority}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">
                    {item.section_name}
                  </span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
                    style={{ backgroundColor: item.stage_color }}
                  >
                    {item.stage_name}
                  </span>
                </div>
              </div>
              {item.notes_in_range.length > 0 && (
                <ul className="mt-2 space-y-1 border-l-2 border-slate-200 pl-3">
                  {item.notes_in_range.map((note) => (
                    <li key={note.id} className="text-xs text-slate-600">
                      <span className="mr-1.5 font-medium text-slate-500">
                        [{note.stage_name_snapshot}]
                      </span>
                      {note.content}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

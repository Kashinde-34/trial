import { useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Copy,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { BlockCategory, DayIndex, TimeBlock, TimetablePlan } from '../../types';
import { CATEGORY_META, CHALLENGE_MODES, DAY_LABELS } from '../../data/defaults';
import {
  formatDaySummary,
  formatMinutesToDuration,
  getBlockDurationMinutes,
  sortBlocksByTime,
} from '../../lib/timeUtils';

interface TimetableViewProps {
  plans: TimetablePlan[];
  activePlan: TimetablePlan;
  onSelectPlan: (planId: string) => void;
  onCreatePlan: (name: string, description: string) => void;
  onRenamePlan: (planId: string, name: string, description: string) => void;
  onDuplicatePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onAddBlock: () => void;
  onEditBlock: (block: TimeBlock) => void;
  onToggleBlockAlarm: (blockId: string) => void;
  onDuplicateBlock: (block: TimeBlock) => void;
  onDeleteBlock: (blockId: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
}

export function TimetableView({
  plans,
  activePlan,
  onSelectPlan,
  onCreatePlan,
  onRenamePlan,
  onDuplicatePlan,
  onDeletePlan,
  onAddBlock,
  onEditBlock,
  onToggleBlockAlarm,
  onDuplicateBlock,
  onDeleteBlock,
  onExportJson,
  onImportJson,
}: TimetableViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dayFilter, setDayFilter] = useState<DayIndex | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<BlockCategory | 'all'>('all');

  const [showPlanModal, setShowPlanModal] = useState<'create' | 'edit' | null>(null);
  const [planNameInput, setPlanNameInput] = useState('');
  const [planDescInput, setPlanDescInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortBlocksByTime(
      activePlan.blocks.filter((b) => {
        if (dayFilter !== 'all' && !b.days.includes(dayFilter)) return false;
        if (categoryFilter !== 'all' && b.category !== categoryFilter) return false;
        if (q && !`${b.title} ${b.notes}`.toLowerCase().includes(q)) return false;
        return true;
      })
    );
  }, [activePlan.blocks, dayFilter, categoryFilter, searchQuery]);

  const totalWeeklyMinutes = useMemo(
    () =>
      activePlan.blocks.reduce(
        (acc, b) => acc + getBlockDurationMinutes(b) * b.days.length,
        0
      ),
    [activePlan.blocks]
  );

  const alarmBlocksCount = useMemo(
    () => activePlan.blocks.filter((b) => b.alarmEnabled).length,
    [activePlan.blocks]
  );

  const openCreatePlan = () => {
    setPlanNameInput('');
    setPlanDescInput('');
    setShowPlanModal('create');
  };

  const openRenamePlan = () => {
    setPlanNameInput(activePlan.name);
    setPlanDescInput(activePlan.description);
    setShowPlanModal('edit');
  };

  const handlePlanModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planNameInput.trim()) return;
    if (showPlanModal === 'create') {
      onCreatePlan(planNameInput.trim(), planDescInput.trim());
    } else if (showPlanModal === 'edit') {
      onRenamePlan(activePlan.id, planNameInput.trim(), planDescInput.trim());
    }
    setShowPlanModal(null);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportJson(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Backup Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Timetable &amp; Plans Editor
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Edit schedules, create weekday or exam templates, and assign wake-up challenges.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#121820] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#121820] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={onAddBlock}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Block
          </button>
        </div>
      </div>

      {/* Multi-Plan Profiles Switcher */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121820]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Saved Timetable Plans ({plans.length})
          </div>
          <button
            type="button"
            onClick={openCreatePlan}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Plan
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const selected = plan.id === activePlan.id;
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                  selected
                    ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/25'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/40 dark:hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  className="text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {plan.name}
                    </span>
                    {selected && (
                      <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {plan.description || 'Custom schedule plan'}
                  </p>
                  <p className="mt-2.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {plan.blocks.length} blocks
                  </p>
                </button>

                {selected && (
                  <div className="mt-3 flex items-center gap-2 border-t border-blue-200/70 pt-3 dark:border-blue-900/50">
                    <button
                      type="button"
                      onClick={openRenamePlan}
                      className="text-xs font-medium text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                      Rename
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <button
                      type="button"
                      onClick={() => onDuplicatePlan(plan.id)}
                      className="text-xs font-medium text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                      Duplicate
                    </button>
                    {plans.length > 1 && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <button
                          type="button"
                          onClick={() => onDeletePlan(plan.id)}
                          className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#121820] lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search blocks or notes..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dayFilter === 'all' ? 'all' : String(dayFilter)}
            onChange={(e) =>
              setDayFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as DayIndex))
            }
            aria-label="Filter by day"
            className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All days</option>
            {DAY_LABELS.map((d) => (
              <option key={d.index} value={d.index}>
                {d.full}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as BlockCategory | 'all')}
            aria-label="Filter by category"
            className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All categories</option>
            {(Object.keys(CATEGORY_META) as BlockCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat].label}
              </option>
            ))}
          </select>

          <span className="ml-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {formatMinutesToDuration(totalWeeklyMinutes)}/wk · {alarmBlocksCount} armed
          </span>
        </div>
      </div>

      {/* Editable Blocks Table / List */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#121820]">
        {filteredBlocks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No matching timetable blocks
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Clear your filters or add a new block to {activePlan.name}.
            </p>
            <button
              type="button"
              onClick={onAddBlock}
              className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <Plus className="h-4 w-4" />
              Add First Block
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredBlocks.map((block) => {
              const catMeta = CATEGORY_META[block.category];
              const challengeLabel =
                CHALLENGE_MODES.find((c) => c.id === block.challengeMode)?.short ?? 'Random';
              const duration = getBlockDurationMinutes(block);

              return (
                <div
                  key={block.id}
                  className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/40 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <div className="w-20 shrink-0 font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                      <div>{block.startTime}</div>
                      <div className="mt-0.5 font-normal text-slate-400">{block.endTime}</div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onEditBlock(block)}
                        className="truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                      >
                        {block.title}
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className={catMeta.colorText}>{catMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDaySummary(block.days)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatMinutesToDuration(duration)}
                        </span>
                        {block.alarmEnabled && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{challengeLabel} lock</span>
                          </>
                        )}
                      </div>
                      {block.notes && (
                        <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                          {block.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row actions */}
                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleBlockAlarm(block.id)}
                      className={`inline-flex h-10 min-w-[40px] items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                        block.alarmEnabled
                          ? 'border-amber-300/70 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-slate-400 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:hover:text-slate-200'
                      }`}
                      title={block.alarmEnabled ? 'Disable block alarm' : 'Enable block alarm'}
                      aria-label={block.alarmEnabled ? 'Disable alarm' : 'Enable alarm'}
                    >
                      {block.alarmEnabled ? (
                        <Bell className="h-3.5 w-3.5" />
                      ) : (
                        <BellOff className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onDuplicateBlock(block)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      title="Duplicate block"
                      aria-label={`Duplicate ${block.title}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditBlock(block)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      title="Edit block"
                      aria-label={`Edit ${block.title}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteBlock(block.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-red-900/60 dark:hover:bg-red-950/30 dark:hover:text-red-400"
                      title="Delete block"
                      aria-label={`Delete ${block.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create / Rename Plan Modal */}
      {showPlanModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowPlanModal(null)}
        >
          <form
            onSubmit={handlePlanModalSubmit}
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-w-md space-y-4 rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#121820] sm:rounded-3xl"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {showPlanModal === 'create' ? 'Create New Timetable Plan' : 'Edit Plan Details'}
            </h3>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Plan Name
              </label>
              <input
                type="text"
                value={planNameInput}
                onChange={(e) => setPlanNameInput(e.target.value)}
                placeholder="e.g. Semester 2 Classes, Remote Sprint"
                autoFocus
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                value={planDescInput}
                onChange={(e) => setPlanDescInput(e.target.value)}
                rows={2}
                placeholder="Short summary of when to use this plan"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowPlanModal(null)}
                className="h-12 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-12 flex-1 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-500"
              >
                {showPlanModal === 'create' ? 'Create Plan' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

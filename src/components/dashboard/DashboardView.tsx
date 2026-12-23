import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Send,
  ChevronRight,
  ArrowRight,
  Eye,
  Calendar,
  CheckSquare,
  Activity,
  AlertCircle,
  RefreshCw,
  FileText
} from 'lucide-react';
import { CaseDocument, CaseItem, CaseTask, UserRole } from '../../types';
import { StageBadge } from '../common/Badge';
import { api } from '../../services/api';
import { formatDueDate } from '../../utils/dateUtils';

interface DashboardViewProps {
  cases: CaseItem[];
  tasks: CaseTask[];
  documents?: CaseDocument[];
  onSelectCase: (caseId: string) => void;
  openNewCaseModal: () => void;
  openAIAssistant: () => void;
  userRole: UserRole;
  currentUser?: { id: string; name: string; email: string; role: UserRole } | null;
  searchQuery?: string;
  onNavigateTab?: (tab: any, options?: { stageIds?: number[]; category?: string }) => void;
}

interface DashboardStatsPayload {
  activeCasesCount?: number;
  inReviewCount?: number;
  rfeCasesCount?: number;
  pendingTasksCount?: number;
  funnel?: {
    intake: number;
    strategy: number;
    forms: number;
    drafting: number;
    filing: number;
  };
}

interface ActivityItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  type: 'info' | 'success' | 'warning';
  tab: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  cases,
  tasks,
  documents = [],
  onSelectCase,
  userRole,
  currentUser,
  searchQuery = '',
  onNavigateTab,
}) => {
  const [dbStats, setDbStats] = useState<DashboardStatsPayload | null>(null);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const [statsRes, notifRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/notifications')
      ]);

      if (statsRes.success && statsRes.data) {
        setDbStats(statsRes.data);
      }
      if (notifRes.success && Array.isArray(notifRes.data)) {
        setRecentActivity(notifRes.data);
      }
    } catch (err: any) {
      setFetchError(err?.message || 'Failed to load dashboard metrics from server.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // ── Accurate Case Status Classification (excluding Archived from active counts) ──
  const isArchivedCase = (c: CaseItem) => (c.status || '').toLowerCase().trim() === 'archived';

  const isDeliveredCase = (c: CaseItem) => {
    if (isArchivedCase(c)) return false;
    const s = (c.status || '').toLowerCase().trim();
    return s === 'delivered' || s === 'final documents released' || Number(c.currentStage) === 7;
  };

  const isCompletedCase = (c: CaseItem) => {
    if (isArchivedCase(c) || isDeliveredCase(c)) return false;
    const s = (c.status || '').toLowerCase().trim();
    return s === 'completed' || s === 'preparation finished' || Number(c.currentStage) === 6;
  };

  const isInProgressCase = (c: CaseItem) => {
    if (isArchivedCase(c) || isCompletedCase(c) || isDeliveredCase(c)) return false;
    const stage = Number(c.currentStage);
    return stage >= 1 && stage <= 5;
  };

  const archivedCases = useMemo(() => cases.filter(isArchivedCase), [cases]);
  const inProgressCases = useMemo(() => cases.filter(isInProgressCase), [cases]);
  const completedCases = useMemo(() => cases.filter(isCompletedCase), [cases]);
  const deliveredCases = useMemo(() => cases.filter(isDeliveredCase), [cases]);

  // Apply global search query to "Cases in Progress" without falling back to completed/archived cases
  const filteredCasesInProgress = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inProgressCases;
    return inProgressCases.filter(c =>
      (c.clientName || '').toLowerCase().includes(q) ||
      (c.caseNumber || '').toLowerCase().includes(q) ||
      (c.petitionCategory || '').toLowerCase().includes(q) ||
      (c.assignedWriter || '').toLowerCase().includes(q)
    );
  }, [inProgressCases, searchQuery]);

  // ── Role-scoped Pending Reviews (Stage 4: Petition Drafting & Review ONLY + Pending Review docs) ──
  const canViewReviews = userRole === 'superadmin' || userRole === 'admin' || userRole === 'reviewer';

  const pendingReviewCases = useMemo(() => {
    return cases.filter(c => !isArchivedCase(c) && Number(c.currentStage) === 4);
  }, [cases]);

  const pendingReviewDocs = useMemo(() => {
    const accessibleCaseIds = new Set(cases.map(c => c.id));
    return documents.filter(d => {
      const s = (d.status || '').toLowerCase();
      const inScope = userRole === 'superadmin' || userRole === 'admin' || accessibleCaseIds.has(d.caseId);
      return inScope && (s === 'pending review' || s === 'under review' || s === 'needs revision');
    });
  }, [documents, cases, userRole]);

  // ── Role-scoped Assigned Tasks ──────────────────────────────────────────
  const visiblePendingTasks = useMemo(() => {
    const myName = (currentUser?.name || '').toLowerCase().trim();
    const accessibleCaseIds = new Set(cases.map(c => c.id));
    return tasks
      .filter(t => !t.completed)
      .filter(t => {
        if (userRole === 'superadmin' || userRole === 'admin') return true;
        const assignedTo = (t.assignedToName || '').toLowerCase();
        const assignedRole = (t.assignedRole || '').toLowerCase();
        return (myName && assignedTo.includes(myName)) || assignedRole === userRole || accessibleCaseIds.has(t.caseId);
      })
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
  }, [tasks, cases, userRole, currentUser]);

  // ── Upcoming Deadlines (Cases + Tasks with real dates) ──────────────────
  const upcomingDeadlines = useMemo(() => {
    const items: { id: string; title: string; subtitle: string; dueDate: string; type: 'case' | 'task'; caseId?: string }[] = [];

    inProgressCases.forEach(c => {
      if (c.targetFilingDate) {
        items.push({
          id: `case-${c.id}`,
          title: `${c.clientName || 'Client'} (${c.caseNumber})`,
          subtitle: `${c.petitionCategory || 'EB-2 NIW'} • Target Filing`,
          dueDate: c.targetFilingDate,
          type: 'case',
          caseId: c.id
        });
      }
    });

    visiblePendingTasks.forEach(t => {
      if (t.dueDate) {
        items.push({
          id: `task-${t.id}`,
          title: t.title,
          subtitle: `Task • ${t.assignedToName || t.assignedRole} (Stage ${t.stageId})`,
          dueDate: t.dueDate,
          type: 'task',
          caseId: t.caseId
        });
      }
    });

    return items
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);
  }, [inProgressCases, visiblePendingTasks]);

  // Prefer backend stats for admin/superadmin total if loaded and consistent, otherwise role-filtered cases
  const isAdmin = userRole === 'superadmin' || userRole === 'admin';
  const totalCasesDisplay = cases.length;
  const pendingTasksCount = isAdmin && typeof dbStats?.pendingTasksCount === 'number'
    ? dbStats.pendingTasksCount
    : visiblePendingTasks.length;

  const summaryCards = [
    {
      label: isAdmin ? 'Total Cases' : 'My Assigned Cases',
      value: totalCasesDisplay,
      desc: archivedCases.length > 0 ? `${archivedCases.length} archived` : 'Active case records',
      icon: Briefcase,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      border: 'border-blue-100',
      accent: 'border-l-blue-500',
    },
    {
      label: 'In Progress',
      value: inProgressCases.length,
      desc: 'Stages 1–5 active',
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-100',
      accent: 'border-l-amber-500',
    },
    {
      label: 'Completed',
      value: completedCases.length,
      desc: 'Preparation finished (Stage 6)',
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
      accent: 'border-l-emerald-500',
    },
    {
      label: 'Delivered / I-485',
      value: deliveredCases.length,
      desc: 'Delivered or Stage 7 (I-485 Optional)',
      icon: Send,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
      border: 'border-purple-100',
      accent: 'border-l-purple-500',
    },
  ];

  return (
    <div className="space-y-6 pb-12">

      {/* ── Page Heading ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAdmin
              ? 'Overview of all case activity, deadlines, and reviews'
              : `Your ${userRole} workspace overview`}
          </p>
        </div>
        <button
          onClick={fetchDashboardData}
          disabled={isLoading}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {fetchError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            onClick={fetchDashboardData}
            className="px-2.5 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Summary Cards ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`bg-white rounded-xl p-5 border ${card.border} border-l-4 ${card.accent} shadow-xs hover:shadow-md transition-shadow`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`w-8 h-8 rounded-lg ${card.bg} flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${card.color}`} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-3xl font-bold text-slate-900">{card.value}</span>
                <span className="text-[11px] text-slate-400">{card.desc}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Cases in Progress Table ───────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-800 text-sm">Cases in Progress</h2>
            <p className="text-xs text-slate-500 mt-0.5">Active cases in stages 1–5</p>
          </div>
          <button
            onClick={() => onNavigateTab ? onNavigateTab('cases') : null}
            className="text-xs text-blue-600 font-medium flex items-center gap-1 hover:underline cursor-pointer"
          >
            <span>View all cases</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wide">
              <tr>
                <th className="px-5 py-3">Client</th>
                <th className="px-5 py-3">Case Type / Service</th>
                <th className="px-5 py-3">Assigned Staff</th>
                <th className="px-5 py-3">Current Stage</th>
                <th className="px-5 py-3">Due Date</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCasesInProgress.map(c => {
                const assignedStaffName = c.assignedWriter && c.assignedWriter !== '—' && c.assignedWriter !== 'Unassigned'
                  ? c.assignedWriter
                  : 'Unassigned';

                return (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    onClick={() => onSelectCase(c.id)}
                  >
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">
                        {c.clientName || 'Unknown'}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">{c.caseNumber}</div>
                    </td>

                    <td className="px-5 py-3">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-semibold text-[11px]">
                        {c.petitionCategory || c.fieldCategory || 'EB-2 NIW'}
                      </span>
                    </td>

                    <td className="px-5 py-3">
                      <span className={`font-medium ${assignedStaffName !== 'Unassigned' ? 'text-slate-700' : 'text-slate-400'}`}>
                        {assignedStaffName}
                      </span>
                    </td>

                    <td className="px-5 py-3">
                      <StageBadge stageId={c.currentStage} />
                    </td>

                    <td className="px-5 py-3">
                      <span className="text-slate-600 font-medium">
                        {formatDueDate(c.targetFilingDate)}
                      </span>
                    </td>

                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          onSelectCase(c.id);
                        }}
                        className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-700 font-medium text-[11px] transition-colors cursor-pointer"
                      >
                        Open Case
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredCasesInProgress.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">
                    {searchQuery ? 'No in-progress cases match your search.' : 'No cases currently in progress.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="block md:hidden divide-y divide-slate-100">
          {filteredCasesInProgress.map(c => (
            <div
              key={c.id}
              className="p-4 hover:bg-slate-50 cursor-pointer space-y-2.5 transition-colors"
              onClick={() => onSelectCase(c.id)}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{c.clientName || 'Unknown'}</h3>
                  <p className="text-[11px] text-slate-400 font-mono">{c.caseNumber}</p>
                </div>
                <span className="inline-block px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-semibold text-[10px] shrink-0">
                  {c.petitionCategory || 'EB-2 NIW'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Staff: <span className={`font-medium ${c.assignedWriter && c.assignedWriter !== '—' && c.assignedWriter !== 'Unassigned' ? 'text-slate-700' : 'text-slate-400'}`}>{c.assignedWriter && c.assignedWriter !== '—' && c.assignedWriter !== 'Unassigned' ? c.assignedWriter : 'Unassigned'}</span></span>
                <span>Due: <span className="text-slate-700 font-medium">{formatDueDate(c.targetFilingDate)}</span></span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <StageBadge stageId={c.currentStage} />
                <button
                  onClick={e => { e.stopPropagation(); onSelectCase(c.id); }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold text-xs cursor-pointer"
                >
                  <span>Open Case</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {filteredCasesInProgress.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">No cases currently in progress.</div>
          )}
        </div>
      </div>

      {/* ── Operational Panels: Pending Reviews, Upcoming Deadlines, Assigned Tasks, Recent Activity ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Pending Reviews (visible to Admin, Superadmin, Reviewer) */}
        {canViewReviews && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-blue-600" />
                <div>
                  <h2 className="font-bold text-slate-800 text-sm">Pending Reviews</h2>
                  <p className="text-xs text-slate-500">
                    {pendingReviewCases.length} case{pendingReviewCases.length === 1 ? '' : 's'} in review • {pendingReviewDocs.length} document{pendingReviewDocs.length === 1 ? '' : 's'} pending
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigateTab ? onNavigateTab('reviews') : null}
                className="text-xs text-blue-600 font-medium hover:underline cursor-pointer"
              >
                Open Reviews
              </button>
            </div>
            <div className="divide-y divide-slate-100 flex-1">
              {pendingReviewCases.slice(0, 4).map(c => (
                <div
                  key={c.id}
                  onClick={() => onSelectCase(c.id)}
                  className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{c.clientName || 'Unknown'}</p>
                    <p className="text-[11px] text-slate-500 font-mono">{c.caseNumber} • {c.petitionCategory}</p>
                  </div>
                  <StageBadge stageId={c.currentStage} />
                </div>
              ))}
              {pendingReviewDocs.slice(0, 3).map(d => (
                <div
                  key={d.id}
                  onClick={() => d.caseId && onSelectCase(d.caseId)}
                  className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate">{d.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{d.category} • Uploaded by {d.uploadedBy}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                    {d.status}
                  </span>
                </div>
              ))}
              {pendingReviewCases.length === 0 && pendingReviewDocs.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No cases or documents awaiting review.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Assigned Tasks */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-600" />
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Assigned Tasks</h2>
                <p className="text-xs text-slate-500">{pendingTasksCount} open task{pendingTasksCount === 1 ? '' : 's'}</p>
              </div>
            </div>
            <button
              onClick={() => onNavigateTab ? onNavigateTab('tasks') : null}
              className="text-xs text-blue-600 font-medium hover:underline cursor-pointer"
            >
              View all tasks
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {visiblePendingTasks.slice(0, 5).map(t => (
              <div
                key={t.id}
                onClick={() => onNavigateTab ? onNavigateTab('tasks') : null}
                className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{t.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {t.assignedToName || t.assignedRole} • Stage {t.stageId} • Due {formatDueDate(t.dueDate)}
                  </p>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 ${
                  t.priority === 'urgent' || t.priority === 'high'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}>
                  {t.priority}
                </span>
              </div>
            ))}
            {visiblePendingTasks.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                No pending tasks assigned.
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-600" />
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Upcoming Deadlines</h2>
                <p className="text-xs text-slate-500">Target filing dates and task due dates</p>
              </div>
            </div>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {upcomingDeadlines.map(item => (
              <div
                key={item.id}
                onClick={() => item.caseId ? onSelectCase(item.caseId) : onNavigateTab?.('tasks')}
                className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                </div>
                <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md shrink-0">
                  {formatDueDate(item.dueDate)}
                </span>
              </div>
            ))}
            {upcomingDeadlines.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                No upcoming deadlines scheduled.
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity (from live /dashboard/notifications) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-600" />
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Recent Activity</h2>
                <p className="text-xs text-slate-500">Latest documents, messages, and tasks</p>
              </div>
            </div>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {recentActivity.slice(0, 6).map(item => (
              <div
                key={item.id}
                onClick={() => onNavigateTab ? onNavigateTab(item.tab) : null}
                className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-800 truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{item.desc}</p>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0 whitespace-nowrap">{item.time}</span>
              </div>
            ))}
            {!isLoading && recentActivity.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                No recent activity recorded yet.
              </div>
            )}
            {isLoading && recentActivity.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                Loading recent activity...
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};

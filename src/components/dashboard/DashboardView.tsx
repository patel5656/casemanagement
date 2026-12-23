import React from 'react';
import { 
  Briefcase, 
  CheckCircle2, 
  Clock, 
  Send,
  ChevronRight,
  ArrowRight,
  Eye,
  Inbox
} from 'lucide-react';
import { CaseItem, CaseTask, UserRole } from '../../types';
import { StageBadge } from '../common/Badge';
import { api } from '../../services/api';
import { formatDueDate } from '../../utils/dateUtils';

interface DashboardViewProps {
  cases: CaseItem[];
  tasks: CaseTask[];
  onSelectCase: (caseId: string) => void;
  openNewCaseModal: () => void;
  openAIAssistant: () => void;
  userRole: UserRole;
  onNavigateTab?: (tab: any, options?: { stageIds?: number[]; category?: string }) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  cases,
  tasks,
  onSelectCase,
  userRole,
  onNavigateTab,
}) => {
  const [dbStats, setDbStats] = React.useState<any>(null);

  React.useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/dashboard/stats');
        if (res.success) {
          setDbStats(res.data);
        }
      } catch (err) {
        console.error('Error fetching dashboard stats from backend:', err);
      }
    };
    fetchStats();
  }, [cases, tasks]);

  // ── Summary card counts calculated from actual case records ──────────────
  // Completed = preparation finished. Delivered = final documents released to the client.
  const isCompletedCase = (c: CaseItem) => {
    const s = (c.status || '').toLowerCase().trim();
    const stage = Number(c.currentStage);
    return s === 'completed' || s === 'preparation finished' || stage === 6;
  };

  const isDeliveredCase = (c: CaseItem) => {
    const s = (c.status || '').toLowerCase().trim();
    const stage = Number(c.currentStage);
    return s === 'delivered' || s === 'final documents released' || stage === 7;
  };

  const isInProgressCase = (c: CaseItem) => {
    if (isCompletedCase(c) || isDeliveredCase(c)) return false;
    const stage = Number(c.currentStage);
    return stage >= 1 && stage <= 5;
  };

  const totalCases = cases.length;
  const inProgressCases = cases.filter(isInProgressCase);
  const completedCases = cases.filter(isCompletedCase);
  const deliveredCases = cases.filter(isDeliveredCase);

  // ── "Cases in Progress" table data ───────────────────────────────────────
  const casesInProgress = inProgressCases.length > 0 ? inProgressCases : cases;

  // ── "Needs Your Review" ──────────────────────────────────────────────────
  // Hidden until review tracking works. Once enabled, show pending items or No items awaiting review.
  const isReviewTrackingActive = false;
  const pendingReviews: any[] = [];

  const getStageName = (stageId: number) => {
    const stageMap: Record<number, string> = {
      1: 'Consultation & Onboarding',
      2: 'Strategy & Recommenders',
      3: 'Forms Preparation',
      4: 'Drafting & Review',
      5: 'Package & Filing',
      6: 'Post-Filing',
      7: 'Final Review',
    };
    return stageMap[stageId] || `Stage ${stageId}`;
  };

  const summaryCards = [
    {
      label: 'Total Cases',
      value: totalCases,
      desc: 'All case petitions',
      icon: Briefcase,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      border: 'border-blue-100',
      accent: 'border-l-blue-500',
    },
    {
      label: 'In Progress',
      value: inProgressCases.length,
      desc: 'Preparation in progress',
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-100',
      accent: 'border-l-amber-500',
    },
    {
      label: 'Completed',
      value: completedCases.length,
      desc: 'Preparation finished',
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
      accent: 'border-l-emerald-500',
    },
    {
      label: 'Delivered',
      value: deliveredCases.length,
      desc: 'Final documents released',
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
      <div>
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
        <p className="text-xs text-slate-500 mt-0.5">Overview of all case activity</p>
      </div>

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
              <div className="mt-3">
                <span className="text-3xl font-bold text-slate-900">{card.value}</span>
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
            <p className="text-xs text-slate-500 mt-0.5">Cases currently being prepared</p>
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
              {casesInProgress.map(c => {
                const localWriter = (c.id ? localStorage.getItem(`case_writer_${c.id}`) : null) ||
                                    (c.caseNumber ? localStorage.getItem(`case_writer_${c.caseNumber}`) : null);
                const assignedStaffName = (localWriter && localWriter.trim() && localWriter !== 'Unassigned')
                  ? localWriter.trim()
                  : (c.assignedWriter && c.assignedWriter !== '—' && c.assignedWriter !== 'Unassigned' ? c.assignedWriter : 'Unassigned');

                const localDueDate = (c.id ? localStorage.getItem(`case_due_date_${c.id}`) : null) ||
                                     (c.caseNumber ? localStorage.getItem(`case_due_date_${c.caseNumber}`) : null);
                const displayDueDate = localDueDate || c.targetFilingDate;

                return (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    onClick={() => onSelectCase(c.id)}
                  >
                  {/* Client */}
                  <td className="px-5 py-3">
                    <div className="font-semibold text-slate-800 group-hover:text-blue-600 transition-colors">
                      {c.clientName || 'Unknown'}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">{c.caseNumber}</div>
                  </td>

                  {/* Case Type / Service */}
                  <td className="px-5 py-3">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-semibold text-[11px]">
                      {c.petitionCategory || c.fieldCategory || 'EB-2 NIW'}
                    </span>
                  </td>

                  {/* Assigned Staff */}
                  <td className="px-5 py-3">
                    <span className={`font-medium ${c.assignedWriter && c.assignedWriter !== '—' && c.assignedWriter !== 'Unassigned' ? 'text-slate-700' : 'text-slate-400'}`}>
                      {assignedStaffName}
                    </span>
                  </td>

                  {/* Current Stage */}
                  <td className="px-5 py-3">
                    <StageBadge stageId={c.currentStage} />
                  </td>

                  {/* Due Date */}
                  <td className="px-5 py-3">
                    <span className="text-slate-600 font-medium">
                      {formatDueDate(displayDueDate)}
                    </span>
                  </td>

                  {/* Action */}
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
              {casesInProgress.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-400 text-xs">
                    No cases in progress.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="block md:hidden divide-y divide-slate-100">
          {casesInProgress.map(c => (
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
          {casesInProgress.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">No cases in progress.</div>
          )}
        </div>
      </div>

      {/* ── Needs Your Review ────────────────────────────────────────────── */}
      {/* Hidden until review tracking works. Once enabled, show pending items or No items awaiting review. */}
      {isReviewTrackingActive && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-800 text-sm">Needs Your Review</h2>
              <p className="text-xs text-slate-500 mt-0.5">Items awaiting administrator review</p>
            </div>
          </div>
          {pendingReviews.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {/* Table Header */}
              <div className="hidden sm:grid grid-cols-3 px-5 py-2.5 bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                <span>Client</span>
                <span>Item</span>
                <span>Date Submitted</span>
              </div>
              {pendingReviews.map((item: any) => (
                <div
                  key={item.id}
                  className="px-5 py-3 hover:bg-blue-50/40 cursor-pointer transition-colors flex flex-col sm:grid sm:grid-cols-3 gap-1"
                  onClick={() => item.caseId && onSelectCase(item.caseId)}
                >
                  <span className="text-xs font-semibold text-slate-800">{item.clientName}</span>
                  <span className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Eye className="w-3 h-3 text-blue-500 shrink-0" />
                    {item.itemName}
                  </span>
                  <span className="text-xs text-slate-500">{item.dateSubmitted}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-slate-400 text-xs">
              No items awaiting review.
            </div>
          )}
        </div>
      )}

    </div>
  );
};

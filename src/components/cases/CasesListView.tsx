import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  ChevronRight, 
  ChevronDown,
  Users, 
  RotateCcw, 
  X,
  MoreVertical,
  Archive,
  Trash2,
  ExternalLink
} from 'lucide-react';
import { CaseItem, UserRole } from '../../types';
import { StageBadge } from '../common/Badge';
import { formatDueDate } from '../../utils/dateUtils';

export interface FunnelStageConfig {
  id: string;
  cat: string;
  stages: string;
  stageIds: number[];
}

export const FUNNEL_STAGES: FunnelStageConfig[] = [
  { id: 'stage-1', cat: 'Consultation & Onboarding', stages: 'Stage 1', stageIds: [1] },
  { id: 'stage-2', cat: 'Strategy & Recommenders', stages: 'Stage 2', stageIds: [2] },
  { id: 'stage-3', cat: 'Forms Preparation', stages: 'Stage 3', stageIds: [3] },
  { id: 'stage-4', cat: 'Drafting & Review', stages: 'Stage 4', stageIds: [4] },
  { id: 'stage-5-6', cat: 'Package & Filing', stages: 'Stages 5 - 6', stageIds: [5, 6, 7] },
];

interface CasesListViewProps {
  cases: CaseItem[];
  onSelectCase: (caseId: string) => void;
  openNewCaseModal: () => void;
  userRole?: UserRole;
  onArchiveCase?: (caseId: string) => void;
  onDeleteCase?: (caseId: string) => void;
}

export const CasesListView: React.FC<CasesListViewProps> = ({
  cases,
  onSelectCase,
  openNewCaseModal,
  userRole = 'admin',
  onArchiveCase,
  onDeleteCase,
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Helper to parse active stage filter from URL search parameters
  const parseStageFromParams = () => {
    const stageIdsParam = searchParams.get('stageIds');
    const categoryParam = searchParams.get('category');

    if (stageIdsParam) {
      const ids = stageIdsParam.split(',').map(n => Number(n.trim())).filter(n => !isNaN(n));
      const matched = FUNNEL_STAGES.find(g => 
        g.stageIds.length === ids.length && g.stageIds.every(id => ids.includes(id))
      );
      if (matched) return matched.id;
    }

    if (categoryParam) {
      const matched = FUNNEL_STAGES.find(g => 
        g.cat.toLowerCase() === categoryParam.toLowerCase()
      );
      if (matched) return matched.id;
    }

    return 'all';
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedStaff, setSelectedStaff] = useState<string>('all');
  const [selectedStage, setSelectedStage] = useState<string>(parseStageFromParams);
  const [showAdditionalFilters, setShowAdditionalFilters] = useState<boolean>(false);
  const [activeMenuCaseId, setActiveMenuCaseId] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close admin action menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setActiveMenuCaseId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sync selectedStage whenever URL searchParams change
  useEffect(() => {
    const parsed = parseStageFromParams();
    setSelectedStage(parsed);
    if (parsed !== 'all') {
      setShowAdditionalFilters(true);
    }
  }, [searchParams]);

  const currentFunnelGroup = FUNNEL_STAGES.find(g => g.id === selectedStage);
  const isStageFiltered = selectedStage !== 'all' && Boolean(currentFunnelGroup);

  // Derive unique registered staff list from current cases
  const availableStaff = React.useMemo(() => {
    const names = new Set<string>();
    cases.forEach(c => {
      if (c.assignedWriter && c.assignedWriter.trim() && c.assignedWriter !== 'Unassigned') {
        names.add(c.assignedWriter.trim());
      }
    });
    return Array.from(names).sort();
  }, [cases]);

  // Handler to clear stage filter and show all cases
  const handleClearStageFilter = () => {
    setSelectedStage('all');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('stageIds');
    nextParams.delete('category');
    nextParams.delete('stage');
    if (Array.from(nextParams.keys()).length === 0) {
      navigate('/cases', { replace: true });
    } else {
      setSearchParams(nextParams, { replace: true });
    }
  };

  // Handler to change stage dropdown
  const handleStageChange = (newStage: string) => {
    setSelectedStage(newStage);
    const nextParams = new URLSearchParams(searchParams);
    if (newStage === 'all') {
      nextParams.delete('stageIds');
      nextParams.delete('category');
      nextParams.delete('stage');
      navigate('/cases', { replace: true });
    } else {
      const group = FUNNEL_STAGES.find(g => g.id === newStage);
      if (group) {
        nextParams.set('stageIds', group.stageIds.join(','));
        nextParams.set('category', group.cat);
        setSearchParams(nextParams, { replace: true });
      }
    }
  };

  const handleResetAllFilters = () => {
    setSearchTerm('');
    setSelectedType('all');
    setSelectedStatus('all');
    setSelectedStaff('all');
    handleClearStageFilter();
  };

  const hasActiveFilters = 
    searchTerm.trim().length > 0 ||
    selectedType !== 'all' ||
    selectedStatus !== 'all' ||
    selectedStaff !== 'all' ||
    isStageFiltered;

  const filteredCases = cases.filter(c => {
    // 1. Search filter: client name, case ID, field, email
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch = !term || (
      (c.clientName && c.clientName.toLowerCase().includes(term)) ||
      (c.caseNumber && c.caseNumber.toLowerCase().includes(term)) ||
      (c.fieldCategory && c.fieldCategory.toLowerCase().includes(term)) ||
      (c.clientEmail && c.clientEmail.toLowerCase().includes(term))
    );

    // 2. Case Type / Service filter
    const caseType = c.petitionCategory || 'EB-2 NIW';
    const matchesType = selectedType === 'all' || caseType === selectedType;

    // 3. Status filter
    const caseStatus = c.status || 'In Progress';
    const matchesStatus = selectedStatus === 'all' || caseStatus === selectedStatus;

    // 4. Assigned Staff filter
    const assigned = (c.assignedWriter || '').trim();
    const matchesStaff = (() => {
      if (selectedStaff === 'all') return true;
      if (selectedStaff === 'unassigned') {
        return !assigned || assigned === 'Unassigned';
      }
      return assigned === selectedStaff;
    })();

    // 5. Stage filter (under additional filters)
    const matchesStage = (() => {
      if (selectedStage === 'all' || !currentFunnelGroup) return true;
      return currentFunnelGroup.stageIds.includes(Number(c.currentStage));
    })();

    return matchesSearch && matchesType && matchesStatus && matchesStaff && matchesStage;
  });

  const isAdmin = userRole === 'superadmin' || userRole === 'admin';

  return (
    <div className="space-y-4 sm:space-y-6 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">Cases</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
              {filteredCases.length} {filteredCases.length === 1 ? 'case' : 'cases'}
            </span>
            {isStageFiltered && (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 border border-blue-200">
                Stage: {currentFunnelGroup?.stages}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage active client petitions, services, and workflows.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <button
              onClick={openNewCaseModal}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold text-xs hover:bg-blue-700 transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Case</span>
            </button>
          )}
        </div>
      </div>

      {/* Simplified Filters Bar: Search | Case Type / Service | Status | Assigned Staff */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-center">
          {/* 1. Search */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search client, case ID, field..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* 2. Case Type / Service */}
          <div>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium truncate"
            >
              <option value="all">All Case Types / Services</option>
              <option value="EB-2 NIW">EB-2 NIW</option>
              <option value="EB-1A">EB-1A</option>
              <option value="O-1">O-1</option>
              <option value="Profile Building">Profile Building</option>
              <option value="Resume Building">Resume Building</option>
            </select>
          </div>

          {/* 3. Status */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium truncate"
            >
              <option value="all">All Statuses</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Delivered">Delivered</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          {/* 4. Assigned Staff */}
          <div>
            <select
              value={selectedStaff}
              onChange={(e) => setSelectedStaff(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium truncate"
            >
              <option value="all">All Assigned Staff</option>
              <option value="unassigned">Unassigned</option>
              {availableStaff.map((staffName) => (
                <option key={staffName} value={staffName}>
                  {staffName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Additional Filters Toggle */}
        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
          <button
            type="button"
            onClick={() => setShowAdditionalFilters(prev => !prev)}
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 font-semibold cursor-pointer py-1"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Additional Filters {isStageFiltered && '(Stage Active)'}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAdditionalFilters ? 'rotate-180' : ''}`} />
          </button>

          {hasActiveFilters && (
            <button
              onClick={handleResetAllFilters}
              className="text-xs text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1 py-1 px-2 rounded hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Collapsible Additional Filters: Stage */}
        {showAdditionalFilters && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 max-w-sm">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Workflow Stage</label>
              <select
                value={selectedStage}
                onChange={(e) => handleStageChange(e.target.value)}
                className={`w-full border text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium truncate ${
                  isStageFiltered 
                    ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold' 
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <option value="all">All Stages ({cases.length})</option>
                {FUNNEL_STAGES.map(g => {
                  const count = cases.filter(c => g.stageIds.includes(Number(c.currentStage))).length;
                  return (
                    <option key={g.id} value={g.id}>
                      {g.stages}: {g.cat} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            {isStageFiltered && (
              <button
                onClick={handleClearStageFilter}
                className="self-end sm:self-auto mt-2 sm:mt-5 text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer underline"
              >
                Clear Stage Filter
              </button>
            )}
          </div>
        )}
      </div>

      {/* Cases Table Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden" ref={menuRef}>
        {/* Desktop View Table: Client | Case Type / Service | Assigned Staff | Current Stage | Due Date | Action */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Client</th>
                <th className="px-5 py-3.5">Case Type / Service</th>
                <th className="px-5 py-3.5">Assigned Staff</th>
                <th className="px-5 py-3.5">Current Stage</th>
                <th className="px-5 py-3.5">Due Date</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCases.map((c) => {
                const localWriter = (c.id ? localStorage.getItem(`case_writer_${c.id}`) : null) ||
                                    (c.caseNumber ? localStorage.getItem(`case_writer_${c.caseNumber}`) : null);
                const assignedName = (localWriter && localWriter.trim() && localWriter !== 'Unassigned')
                  ? localWriter.trim()
                  : (c.assignedWriter && c.assignedWriter.trim() && c.assignedWriter !== 'Unassigned' ? c.assignedWriter.trim() : null);

                const localDueDate = (c.id ? localStorage.getItem(`case_due_date_${c.id}`) : null) ||
                                     (c.caseNumber ? localStorage.getItem(`case_due_date_${c.caseNumber}`) : null);
                const displayDueDate = localDueDate || c.targetFilingDate;

                const isMenuOpen = activeMenuCaseId === c.id;

                return (
                  <tr 
                    key={c.id} 
                    className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                    onClick={() => onSelectCase(c.id)}
                  >
                    {/* Client */}
                    <td className="px-5 py-4">
                      <div className="font-bold text-slate-900 text-sm group-hover:text-blue-600 transition-colors">
                        {c.clientName || 'Unnamed Client'}
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-0.5">
                        {c.caseNumber}
                      </div>
                    </td>

                    {/* Case Type / Service */}
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {c.petitionCategory || 'EB-2 NIW'}
                      </span>
                    </td>

                    {/* Assigned Staff */}
                    <td className="px-5 py-4">
                      {assignedName ? (
                        <div className="font-semibold text-slate-800 text-xs">
                          {assignedName}
                        </div>
                      ) : (
                        <div className="text-slate-400 italic text-xs">
                          Unassigned
                        </div>
                      )}
                    </td>

                    {/* Current Stage */}
                    <td className="px-5 py-4">
                      <StageBadge stageId={c.currentStage} showCategory={false} />
                    </td>

                    {/* Due Date */}
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-800 text-xs">
                        {formatDueDate(displayDueDate)}
                      </div>
                    </td>

                    {/* Action */}
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 relative">
                        {/* Primary Open Case Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCase(c.id);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white font-semibold text-xs transition-colors shadow-2xs cursor-pointer"
                        >
                          <span>Open Case</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>

                        {/* Administrator-Only Action Menu */}
                        {isAdmin && (
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuCaseId(prev => prev === c.id ? null : c.id);
                              }}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                              title="Administrator Actions"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {isMenuOpen && (
                              <div 
                                className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 text-left text-xs animate-in fade-in"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuCaseId(null);
                                    onSelectCase(c.id);
                                  }}
                                  className="w-full px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-medium cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Open Case</span>
                                </button>

                                {onArchiveCase && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuCaseId(null);
                                      if (window.confirm(`Are you sure you want to archive case ${c.caseNumber} (${c.clientName})?`)) {
                                        onArchiveCase(c.id);
                                      }
                                    }}
                                    className="w-full px-3 py-2 text-amber-700 hover:bg-amber-50 flex items-center gap-2 font-medium cursor-pointer"
                                  >
                                    <Archive className="w-3.5 h-3.5 text-amber-500" />
                                    <span>Archive Case</span>
                                  </button>
                                )}

                                {onDeleteCase && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuCaseId(null);
                                      if (window.confirm(`Are you sure you want to permanently delete case ${c.caseNumber} (${c.clientName})? This cannot be undone.`)) {
                                        onDeleteCase(c.id);
                                      }
                                    }}
                                    className="w-full px-3 py-2 text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium cursor-pointer border-t border-slate-100"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Delete Case</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile View Cards */}
        <div className="block md:hidden divide-y divide-slate-100">
          {filteredCases.map((c) => {
            const assignedName = c.assignedWriter && c.assignedWriter.trim() && c.assignedWriter !== 'Unassigned'
              ? c.assignedWriter.trim()
              : 'Unassigned';

            const isMenuOpen = activeMenuCaseId === c.id;

            return (
              <div
                key={c.id}
                className="p-4 hover:bg-slate-50 transition-colors cursor-pointer space-y-3"
                onClick={() => onSelectCase(c.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-blue-50 text-blue-700 border-blue-200">
                        {c.petitionCategory || 'EB-2 NIW'}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 font-semibold">{c.caseNumber}</span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm leading-snug">{c.clientName}</h3>
                  </div>

                  {isAdmin && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuCaseId(prev => prev === c.id ? null : c.id);
                        }}
                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {isMenuOpen && (
                        <div 
                          className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 text-left text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuCaseId(null);
                              onSelectCase(c.id);
                            }}
                            className="w-full px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-medium"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                            <span>Open Case</span>
                          </button>

                          {onArchiveCase && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuCaseId(null);
                                if (window.confirm(`Are you sure you want to archive case ${c.caseNumber} (${c.clientName})?`)) {
                                  onArchiveCase(c.id);
                                }
                              }}
                              className="w-full px-3 py-2 text-amber-700 hover:bg-amber-50 flex items-center gap-2 font-medium"
                            >
                              <Archive className="w-3.5 h-3.5 text-amber-500" />
                              <span>Archive Case</span>
                            </button>
                          )}

                          {onDeleteCase && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuCaseId(null);
                                if (window.confirm(`Are you sure you want to delete case ${c.caseNumber} (${c.clientName})?`)) {
                                  onDeleteCase(c.id);
                                }
                              }}
                              className="w-full px-3 py-2 text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium border-t border-slate-100"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              <span>Delete Case</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <StageBadge stageId={c.currentStage} showCategory={false} />
                  {c.status && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {c.status}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-slate-400">Assigned Staff</span>
                    <span className="font-medium text-slate-800">{assignedName}</span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-slate-400">Due Date</span>
                    <span className="font-medium text-slate-800">{formatDueDate(c.targetFilingDate)}</span>
                  </div>
                </div>

                <div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCase(c.id);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer"
                  >
                    <span>Open Case</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredCases.length === 0 && (
          <div className="p-8 sm:p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <Filter className="w-6 h-6" />
            </div>
            <p className="text-slate-800 font-semibold text-sm">
              No cases match the current filter criteria.
            </p>
            <p className="text-slate-500 text-xs mt-1">
              Try adjusting your search query or reset the filters.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button 
                onClick={handleResetAllFilters} 
                className="px-4 py-2 border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg cursor-pointer inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset all filters</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

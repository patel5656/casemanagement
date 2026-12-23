import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  ChevronRight,
  GitCompare,
  FileText,
  AlertCircle,
  Clock,
  Send,
  MessageSquarePlus
} from 'lucide-react';
import { CaseDocument, CaseItem, StageId, UserRole } from '../../types';
import { StageBadge, RiskBadge } from '../common/Badge';
import { api } from '../../services/api';

interface ReviewsViewProps {
  cases: CaseItem[];
  documents?: CaseDocument[];
  userRole?: UserRole;
  currentUser?: { id: string; name: string; email: string; role: UserRole } | null;
  onSelectCase: (caseId: string) => void;
  openAIAssistant: () => void;
  onUpdateStage?: (caseId: string, stageId: StageId) => Promise<void>;
  onUpdateCase?: (caseId: string, updates: Partial<CaseItem>) => void;
}

interface ReviewNoteItem {
  id: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

interface BackendReviewItem {
  id: string;
  caseId: string;
  stageId: number;
  revision: number;
  previousReviewId?: string | null;
  title: string;
  status: 'Pending' | 'Approved' | 'Changes Requested' | 'Rejected';
  submittedById?: string;
  submittedByName?: string;
  reviewerName?: string | null;
  decisionNotes?: string | null;
  submittedAt: string;
  decidedAt?: string | null;
  draftText?: string;
  notes?: ReviewNoteItem[];
}

interface DiffSegment {
  type: 'equal' | 'add' | 'delete';
  text: string;
}

/**
 * Local word-level LCS diff fallback used while editing drafts prior to server comparison.
 */
function computeLocalWordDiff(oldText: string, newText: string): DiffSegment[] {
  const oldTokens = oldText.trim() ? oldText.split(/(\s+)/) : [];
  const newTokens = newText.trim() ? newText.split(/(\s+)/) : [];
  const m = oldTokens.length;
  const n = newTokens.length;

  if (m * n > 250000) {
    const oldLines = oldText.split('\n');
    const newLines = newText.split('\n');
    const result: DiffSegment[] = [];
    const maxLen = Math.max(oldLines.length, newLines.length);
    for (let i = 0; i < maxLen; i++) {
      if (oldLines[i] === newLines[i]) {
        if (oldLines[i] !== undefined) result.push({ type: 'equal', text: oldLines[i] + '\n' });
      } else {
        if (oldLines[i] !== undefined) result.push({ type: 'delete', text: oldLines[i] + '\n' });
        if (newLines[i] !== undefined) result.push({ type: 'add', text: newLines[i] + '\n' });
      }
    }
    return result;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldTokens[i] === newTokens[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const tokens: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldTokens[i] === newTokens[j]) {
      tokens.push({ type: 'equal', text: oldTokens[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ type: 'delete', text: oldTokens[i] });
      i++;
    } else {
      tokens.push({ type: 'add', text: newTokens[j] });
      j++;
    }
  }
  while (i < m) tokens.push({ type: 'delete', text: oldTokens[i++] });
  while (j < n) tokens.push({ type: 'add', text: newTokens[j++] });
  return tokens;
}

export const ReviewsView: React.FC<ReviewsViewProps> = ({
  cases,
  documents = [],
  userRole = 'reviewer',
  currentUser = null,
  onSelectCase,
  openAIAssistant,
  onUpdateStage,
  onUpdateCase
}) => {
  const canDecideReview = userRole === 'superadmin' || userRole === 'admin' || userRole === 'reviewer';
  const canSubmitDraft = userRole === 'superadmin' || userRole === 'admin' || userRole === 'writer';

  // Stage 4 ("Petition Drafting & Review") is the ONLY review stage in the 7-stage workflow.
  // Stage 7 is "Concurrent Form I-485 (Optional)" and is NOT a review stage.
  const stage4Cases = useMemo(() => {
    return cases.filter(
      c => (c.status || '').toLowerCase() !== 'archived' && Number(c.currentStage) === 4
    );
  }, [cases]);

  const queueCases = stage4Cases;

  const [selectedCaseId, setSelectedCaseId] = useState<string>(stage4Cases[0]?.id || '');
  const selectedCase = useMemo(
    () => stage4Cases.find(c => c.id === selectedCaseId) || stage4Cases[0] || null,
    [stage4Cases, selectedCaseId]
  );

  const [backendReviews, setBackendReviews] = useState<BackendReviewItem[]>([]);
  const [activeReview, setActiveReview] = useState<BackendReviewItem | null>(null);
  const [reviewNotesList, setReviewNotesList] = useState<ReviewNoteItem[]>([]);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [standaloneNote, setStandaloneNote] = useState('');
  const [draftTitle, setDraftTitle] = useState('Petition Draft');
  const [oldDraftText, setOldDraftText] = useState('');
  const [newDraftText, setNewDraftText] = useState('');
  const [serverRedlineSegments, setServerRedlineSegments] = useState<DiffSegment[] | null>(null);
  const [showRedlineEditors, setShowRedlineEditors] = useState(true);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComparingServer, setIsComparingServer] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCaseReviews = async (targetCase: CaseItem) => {
    setIsLoadingReviews(true);
    setServerRedlineSegments(null);
    try {
      const listRes = await api.get('/reviews', { caseId: targetCase.id });
      if (listRes?.success && Array.isArray(listRes.data)) {
        const list: BackendReviewItem[] = listRes.data;
        setBackendReviews(list);

        if (list.length > 0) {
          const latest = list[0];
          const previous = list[1];
          const [latestDetail, prevDetail] = await Promise.all([
            api.get(`/reviews/${latest.id}`).catch(() => null),
            previous ? api.get(`/reviews/${previous.id}`).catch(() => null) : Promise.resolve(null)
          ]);

          const fullLatest: BackendReviewItem = latestDetail?.success && latestDetail.data ? latestDetail.data : latest;
          setActiveReview(fullLatest);
          setReviewNotesList(Array.isArray(fullLatest.notes) ? fullLatest.notes : []);
          setDecisionNotes(fullLatest.decisionNotes || '');
          setDraftTitle(fullLatest.title || 'Petition Draft');

          const newText = fullLatest.draftText || '';
          const oldText = prevDetail?.success && prevDetail.data?.draftText
            ? prevDetail.data.draftText
            : (targetCase.dhanasar?.prong1?.endeavorSummary || newText);

          setNewDraftText(newText);
          setOldDraftText(oldText);

          // If there is a previous revision, load official server redline diff from GET /reviews/:id/redline
          if (fullLatest.previousReviewId) {
            try {
              const redlineRes = await api.get(`/reviews/${fullLatest.id}/redline`);
              if (redlineRes?.success && Array.isArray(redlineRes.data?.segments)) {
                setServerRedlineSegments(redlineRes.data.segments);
              }
            } catch {}
          }
          return;
        }
      }

      // No backend reviews yet for this case
      setBackendReviews([]);
      setActiveReview(null);
      setReviewNotesList([]);
      setDecisionNotes('');
      const initialDraft =
        targetCase.dhanasar?.prong1?.endeavorSummary ||
        `Petitioner presents ${targetCase.clientName}'s proposed endeavor in ${targetCase.fieldCategory || 'their specialized field'}.`;
      setOldDraftText(initialDraft);
      setNewDraftText(initialDraft);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to load reviews from server.' });
    } finally {
      setIsLoadingReviews(false);
    }
  };

  useEffect(() => {
    if (!selectedCase) return;
    setStatusMessage(null);
    loadCaseReviews(selectedCase);
  }, [selectedCase?.id]);

  const caseDocuments = useMemo(() => {
    if (!selectedCase) return [];
    return documents.filter(d => d.caseId === selectedCase.id);
  }, [documents, selectedCase]);

  const displayedSegments = useMemo(() => {
    if (serverRedlineSegments) return serverRedlineSegments;
    return computeLocalWordDiff(oldDraftText, newDraftText);
  }, [serverRedlineSegments, oldDraftText, newDraftText]);

  const diffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    displayedSegments.forEach(seg => {
      const words = seg.text.split(/\s+/).filter(Boolean).length;
      if (seg.type === 'add') added += words;
      if (seg.type === 'delete') removed += words;
    });
    return { added, removed };
  }, [displayedSegments]);

  const pendingReview = useMemo(
    () => backendReviews.find(r => r.status === 'Pending') || null,
    [backendReviews]
  );

  // Server-side Redline API comparison via POST /api/reviews/redline
  const handleCompareViaServer = async () => {
    setIsComparingServer(true);
    setStatusMessage(null);
    try {
      const res = await api.post('/reviews/redline', {
        oldText: oldDraftText,
        newText: newDraftText
      });
      if (res?.success && Array.isArray(res.data?.segments)) {
        setServerRedlineSegments(res.data.segments);
      } else {
        throw new Error(res?.error || 'Server redline comparison failed.');
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to run server redline comparison.' });
    } finally {
      setIsComparingServer(false);
    }
  };

  // Submit a new draft revision for Stage 4 review (POST /api/reviews)
  const handleSubmitDraftForReview = async () => {
    if (!selectedCase || !canSubmitDraft || isSubmitting) return;
    if (!newDraftText.trim()) {
      setStatusMessage({ type: 'error', text: 'Please enter draft text before submitting for review.' });
      return;
    }
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await api.post('/reviews', {
        caseId: selectedCase.id,
        title: draftTitle.trim() || 'Petition Draft',
        draftText: newDraftText
      });
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to submit draft for review.');
      }
      setStatusMessage({ type: 'success', text: `Draft revision ${res.data?.revision || ''} submitted for Stage 4 review.` });
      await loadCaseReviews(selectedCase);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to submit draft for review.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Add a review note (POST /api/reviews/:id/notes)
  const handleAddStandaloneNote = async () => {
    if (!activeReview?.id || !standaloneNote.trim() || isSubmitting) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await api.post(`/reviews/${activeReview.id}/notes`, {
        content: standaloneNote.trim()
      });
      if (!res?.success || !res.data) {
        throw new Error(res?.error || 'Failed to save review note.');
      }
      setReviewNotesList(prev => [...prev, res.data]);
      setStandaloneNote('');
      setStatusMessage({ type: 'success', text: 'Review note saved.' });
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to save review note.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submit formal review decision (POST /api/reviews/:id/decision)
  const handleDecision = async (decision: 'approve' | 'request_changes') => {
    if (!selectedCase || !canDecideReview || isSubmitting) return;
    if (!pendingReview?.id) {
      setStatusMessage({
        type: 'error',
        text: 'No pending draft revision exists for this Stage 4 case. Submit a draft for review first.'
      });
      return;
    }
    if (decision === 'request_changes' && decisionNotes.trim().length < 3) {
      setStatusMessage({
        type: 'error',
        text: 'Review notes (minimum 3 characters) are required when requesting redline changes.'
      });
      return;
    }

    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await api.post(`/reviews/${pendingReview.id}/decision`, {
        decision,
        notes: decisionNotes.trim() || undefined
      });
      if (!res?.success) {
        throw new Error(res?.error || 'Failed to record review decision.');
      }

      if (decision === 'approve' && Number(selectedCase.currentStage) === 4 && onUpdateStage) {
        try {
          await onUpdateStage(selectedCase.id, 5);
          if (onUpdateCase) onUpdateCase(selectedCase.id, { currentStage: 5 });
          const nextStage4 = stage4Cases.find(c => c.id !== selectedCase.id);
          setSelectedCaseId(nextStage4?.id || '');
          setStatusMessage({
            type: 'success',
            text: 'Draft approved and case advanced from Stage 4 (Petition Drafting & Review) to Stage 5 (Final Package Preparation).'
          });
          if (nextStage4) {
            await loadCaseReviews(nextStage4);
          }
          return;
        } catch (stageErr: any) {
          setStatusMessage({
            type: 'error',
            text: `Review decision saved as Approved, but advancing to Stage 5 failed: ${stageErr?.message || 'Server error'}`
          });
          await loadCaseReviews(selectedCase);
          return;
        }
      } else {
        setStatusMessage({
          type: 'success',
          text: decision === 'approve'
            ? 'Review decision recorded as Approved.'
            : 'Redline changes requested and persisted to database.'
        });
      }

      await loadCaseReviews(selectedCase);
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to record review decision.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">Legal Review & Redline Workbench</h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Stage 4 (Petition Drafting &amp; Review) approval gate, reviewer notes, and old-vs-new draft redline comparison.
          </p>
        </div>

        <button
          onClick={openAIAssistant}
          className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-amber-50 text-amber-900 border border-amber-300 font-semibold text-xs hover:bg-amber-100 transition-colors flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span>Audit RFE Vulnerabilities</span>
        </button>
      </div>

      {/* Main Review Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Stage 4 Review Queue */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col">
          <div className="p-4 border-b border-slate-200 font-bold text-slate-800 text-sm flex items-center justify-between">
            <span>Stage 4 Review Queue</span>
            <span className="bg-purple-100 text-purple-700 text-xs px-2 py-0.5 rounded-full font-bold">
              {stage4Cases.length} Stage 4
            </span>
          </div>

          <div className="divide-y divide-slate-100 flex-1 overflow-y-auto max-h-64 lg:max-h-[620px]">
            {queueCases.map(c => (
              <div
                key={c.id}
                onClick={() => setSelectedCaseId(c.id)}
                className={`p-4 cursor-pointer transition-colors ${
                  c.id === selectedCase?.id ? 'bg-blue-50/70 border-l-4 border-blue-600' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-xs truncate">{c.clientName}</span>
                  <RiskBadge level={c.riskLevel} />
                </div>
                <div className="text-[11px] text-slate-500 mt-1 truncate">
                  {c.caseNumber} • {c.petitionCategory}
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400">
                  <span>Reviewer: {c.assignedReviewer || 'Unassigned'}</span>
                  <StageBadge stageId={c.currentStage} showCategory={false} />
                </div>
              </div>
            ))}
            {queueCases.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                No cases currently in Stage 4 (Petition Drafting &amp; Review).
              </div>
            )}
          </div>
        </div>

        {/* Right: Review & Redline Workbench */}
        {selectedCase ? (
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200 shadow-xs space-y-5">
              {/* Case Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    {selectedCase.clientName} — {selectedCase.petitionCategory}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {selectedCase.caseNumber} • Stage {selectedCase.currentStage} of 7 • Reviewer: <strong className="text-slate-700">{selectedCase.assignedReviewer || 'Unassigned'}</strong> • {caseDocuments.length} docs
                  </p>
                </div>
                <button
                  onClick={() => onSelectCase(selectedCase.id)}
                  className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                >
                  <span>Full Case File</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {statusMessage && (
                <div className={`p-3 rounded-lg text-xs flex items-center gap-2 border ${
                  statusMessage.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}>
                  {statusMessage.type === 'success'
                    ? <CheckCircle2 className="w-4 h-4 shrink-0" />
                    : <AlertCircle className="w-4 h-4 shrink-0" />}
                  <span>{statusMessage.text}</span>
                </div>
              )}

              {/* Active Revision Status Banner */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700">Review Gate Status:</span>
                  {isLoadingReviews ? (
                    <span className="text-slate-500">Loading reviews...</span>
                  ) : pendingReview ? (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[11px]">
                      Revision {pendingReview.revision} Pending Decision
                    </span>
                  ) : activeReview ? (
                    <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                      activeReview.status === 'Approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}>
                      Revision {activeReview.revision}: {activeReview.status}
                    </span>
                  ) : (
                    <span className="text-slate-500">No draft revision submitted yet</span>
                  )}
                </div>

                {canSubmitDraft && Number(selectedCase.currentStage) === 4 && !pendingReview && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSubmitDraftForReview}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmitting ? 'Submitting...' : 'Submit Draft for Review'}</span>
                  </button>
                )}
              </div>

              {/* Redline Draft Comparison Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GitCompare className="w-4 h-4 text-blue-600" />
                    <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                      Redline Comparison (Old Draft vs. New Draft)
                    </h4>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                      +{diffStats.added} added
                    </span>
                    <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                      -{diffStats.removed} deleted
                    </span>
                    <button
                      type="button"
                      disabled={isComparingServer}
                      onClick={handleCompareViaServer}
                      className="px-2.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {isComparingServer ? 'Comparing...' : 'Sync Server Redline'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRedlineEditors(prev => !prev)}
                      className="text-blue-600 font-semibold hover:underline cursor-pointer"
                    >
                      {showRedlineEditors ? 'Hide Editors' : 'Edit Drafts'}
                    </button>
                  </div>
                </div>

                {showRedlineEditors && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Previous Draft (Old)
                      </label>
                      <textarea
                        rows={5}
                        value={oldDraftText}
                        onChange={(e) => {
                          setOldDraftText(e.target.value);
                          setServerRedlineSegments(null);
                        }}
                        placeholder="Previous draft text..."
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Revised Draft (New)
                      </label>
                      <textarea
                        rows={5}
                        value={newDraftText}
                        onChange={(e) => {
                          setNewDraftText(e.target.value);
                          setServerRedlineSegments(null);
                        }}
                        placeholder="Revised draft text..."
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                {/* Highlighted Redline Diff Preview */}
                <div className="p-3.5 sm:p-4 bg-white border border-slate-200 rounded-xl text-xs leading-relaxed font-mono whitespace-pre-wrap max-h-56 overflow-y-auto">
                  {displayedSegments.length === 0 ? (
                    <span className="text-slate-400 italic">Enter old and new draft text above to inspect redline changes.</span>
                  ) : (
                    displayedSegments.map((seg, idx) => {
                      if (seg.type === 'add') {
                        return (
                          <ins
                            key={idx}
                            className="bg-emerald-100 text-emerald-900 no-underline border-b-2 border-emerald-500 px-0.5 rounded-xs font-semibold"
                          >
                            {seg.text}
                          </ins>
                        );
                      }
                      if (seg.type === 'delete') {
                        return (
                          <del
                            key={idx}
                            className="bg-rose-100 text-rose-800 line-through decoration-rose-500 px-0.5 rounded-xs"
                          >
                            {seg.text}
                          </del>
                        );
                      }
                      return <span key={idx} className="text-slate-700">{seg.text}</span>;
                    })
                  )}
                </div>
              </div>

              {/* Case Documents Summary */}
              {caseDocuments.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    <span>Attached Case Documents ({caseDocuments.length})</span>
                  </h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-36 overflow-y-auto">
                    {caseDocuments.map(doc => (
                      <div key={doc.id} className="px-3 py-2 flex items-center justify-between text-xs bg-slate-50/50">
                        <span className="font-medium text-slate-800 truncate pr-2">{doc.name}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                          {doc.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Formal Decision Notes & Actions */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-800">Decision Notes &amp; Revision Instructions</label>
                <textarea
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  disabled={!canDecideReview || isSubmitting}
                  placeholder="Add reviewer comments, legal citations, or requested redline revisions (required when requesting changes)..."
                  rows={3}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
                />

                {canDecideReview ? (
                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-1">
                    <button
                      type="button"
                      disabled={isSubmitting || !pendingReview}
                      onClick={() => handleDecision('request_changes')}
                      className="w-full sm:w-auto px-4 py-2 rounded-lg border border-rose-300 bg-rose-50 text-rose-700 font-semibold text-xs hover:bg-rose-100 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{isSubmitting ? 'Saving...' : 'Request Redline Revision'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting || !pendingReview}
                      onClick={() => handleDecision('approve')}
                      className="w-full sm:w-auto px-5 py-2 rounded-lg font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isSubmitting ? 'Saving...' : 'Approve Petition Draft'}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 italic">
                    Only the assigned Reviewer, Administrators, and Super Administrators can submit formal review decisions.
                  </p>
                )}
              </div>

              {/* Persisted Review Notes Thread (POST /api/reviews/:id/notes) */}
              {activeReview && (
                <div className="space-y-2.5 pt-3 border-t border-slate-100">
                  <h4 className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5 text-blue-600" />
                    <span>Revision {activeReview.revision} Discussion Notes ({reviewNotesList.length})</span>
                  </h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={standaloneNote}
                      onChange={(e) => setStandaloneNote(e.target.value)}
                      placeholder="Add a persisted review note to this revision..."
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      disabled={isSubmitting || !standaloneNote.trim()}
                      onClick={handleAddStandaloneNote}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs cursor-pointer disabled:opacity-50"
                    >
                      Add Note
                    </button>
                  </div>
                  {reviewNotesList.length > 0 && (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {reviewNotesList.map(n => (
                        <div key={n.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                            <span className="font-bold text-slate-700">{n.authorName} ({n.authorRole})</span>
                            <span>{new Date(n.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-700">{n.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Persisted Revision & Decision History */}
              {backendReviews.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <h4 className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Review Revision History ({backendReviews.length})</span>
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {backendReviews.map(item => (
                      <div key={item.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-bold text-[10px] uppercase px-2 py-0.5 rounded ${
                            item.status === 'Approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'Pending'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}>
                            Rev {item.revision} • {item.status}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {item.reviewerName || item.submittedByName || 'Staff'} • {new Date(item.decidedAt || item.submittedAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-700">{item.decisionNotes || item.title}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="lg:col-span-2 bg-white rounded-xl p-10 border border-slate-200 text-center space-y-2 flex flex-col items-center justify-center">
            <p className="text-slate-700 font-semibold text-sm">No Stage 4 Cases Awaiting Review</p>
            <p className="text-slate-500 text-xs max-w-md">
              Only cases in Stage 4 (Petition Drafting &amp; Review) enter the legal review queue. Once a case reaches Stage 4, it will appear here for draft submission, redline comparison, and approval.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, 
  ChevronRight, 
  ChevronDown,
  Sparkles, 
  FileText, 
  CheckCircle2, 
  Clock, 
  UserCheck, 
  Award, 
  Layers, 
  MessageSquare, 
  Download, 
  Plus, 
  AlertCircle,
  FileSpreadsheet,
  Building2,
  Share2,
  Check,
  Send,
  Edit3,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Slash,
  Paperclip,
  Eye,
  Folder,
  MoreVertical,
  X,
  Upload,
  FilePlus
} from 'lucide-react';
import { CaseItem, StageId, CaseDocument, Recommender, CaseMessage, UserRole } from '../../types';
import { WORKFLOW_STAGES } from '../../data/mockData';
import { StageBadge, RiskBadge, StatusBadge } from '../common/Badge';
import { api } from '../../services/api';
import { downloadDocumentFile } from '../../utils/downloadHelper';
import { getTaskMatchingDocuments } from '../../utils/documentTaskMatcher';
import { DocumentPreviewModal } from '../modals/DocumentPreviewModal';
import { Modal } from '../common/Modal';
import { formatDueDate } from '../../utils/dateUtils';
import { DocumentsDraftsView } from './DocumentsDraftsView';
import { 
  getCaseDriveFolder, 
  GOOGLE_WORKSPACE_STAFF, 
  ClientDriveFolder, 
  updateStaffDriveAccess,
  addFileToCaseDrive,
  createGoogleDocDraft,
  attachFileToTask
} from '../../services/driveService';

export type TaskStatus = 
  | 'Not Started' 
  | 'Awaiting Client' 
  | 'Submitted' 
  | 'Under Review' 
  | 'Revision Required' 
  | 'Approved/Completed' 
  | 'Not Applicable';

export interface StageTaskItem {
  id: string;
  name: string;
  assignedTo: 'Client' | 'Babel Global Team';
  assignedStaffName?: string;
  status: TaskStatus;
  deadline?: string;
  requiredDocs?: string[];
  flowLabel?: string;
  submission?: any;
  workingDocName?: string;
  workingDocUrl?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface StageGroup {
  id: number;
  title: string;
  subtitle: string;
  tasks: StageTaskItem[];
}

export const RESUME_BUILDING_STAGES: StageGroup[] = [
  {
    id: 1,
    title: 'Stage 1: Consultation and Career Onboarding',
    subtitle: 'Career goals evaluation, current resume review, target industry benchmarks & intake',
    tasks: [
      { id: 'res-1-1', name: 'Initial career consultation and target role evaluation', assignedTo: 'Client', status: 'Awaiting Client' },
      { id: 'res-1-2', name: 'Upload existing resume, CV, and target job postings', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Current CV', 'Target Job Descriptions'] },
      { id: 'res-1-3', name: 'Review and confirm resume service agreement', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Signed Agreement'] },
      { id: 'res-1-4', name: 'Career history and achievement intake form completion', assignedTo: 'Client', status: 'Not Started' },
      { id: 'res-1-5', name: 'Senior Resume Strategist profile audit & benchmark approval', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 2,
    title: 'Stage 2: Career History & Credential Verification',
    subtitle: 'Extract quantifiable metrics, leadership accomplishments & educational credentials',
    tasks: [
      { id: 'res-2-1', name: 'Audit career accomplishments and leadership impact metrics', assignedTo: 'Babel Global Team', status: 'Not Started', deadline: 'Mar 05, 2026' },
      { id: 'res-2-2', name: 'Identify target ATS keyword optimization criteria', assignedTo: 'Babel Global Team', status: 'Not Started', deadline: 'Mar 08, 2026' },
      { id: 'res-2-3', name: 'Candidate review and verification of factual achievements', assignedTo: 'Client', status: 'Not Started', deadline: 'Mar 10, 2026' }
    ]
  },
  {
    id: 3,
    title: 'Stage 3: Master Resume Drafting & ATS Optimization',
    subtitle: 'Draft modern executive resume formatted for high ATS scoring & executive impact',
    tasks: [
      { 
        id: 'res-3-1', 
        name: 'Draft Master Executive Resume (ATS & Executive Format)', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started', 
        deadline: 'Mar 15, 2026', 
        workingDocName: 'Master Executive Resume Draft.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Master%20Executive%20Resume%20Draft'
      },
      { id: 'res-3-2', name: 'Run algorithmic ATS compliance scan and keyword optimization', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'res-3-3', name: 'Internal QA editorial audit & quality assurance signoff', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 4,
    title: 'Stage 4: Client Collaborative Review & Revisions',
    subtitle: 'Shared collaborative review and line-by-line fine-tuning in Google Docs',
    tasks: [
      { 
        id: 'res-4-1', 
        name: 'Client reviews first resume draft and enters Google Docs comments', 
        assignedTo: 'Client', 
        status: 'Not Started',
        workingDocName: 'Master Executive Resume Draft.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Master%20Executive%20Resume%20Draft'
      },
      { id: 'res-4-2', name: 'Incorporate candidate revisions, feedback & metric adjustments', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'res-4-3', name: 'Final candidate approval of optimized master resume', assignedTo: 'Client', status: 'Not Started' }
    ]
  },
  {
    id: 5,
    title: 'Stage 5: Final Delivery & LinkedIn Profile Optimization',
    subtitle: 'Release final polished PDF/Word assets and optimized LinkedIn executive bio',
    tasks: [
      { id: 'res-5-1', name: 'Deliver final polished resume in ATS PDF and editable Word formats', assignedTo: 'Babel Global Team', status: 'Not Started', requiredDocs: ['Final ATS Resume PDF', 'Editable Word Format'] },
      { 
        id: 'res-5-2', 
        name: 'Draft LinkedIn Executive Headline, About Section & Bio', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started',
        workingDocName: 'LinkedIn Profile & Executive Bio Draft.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=LinkedIn%20Profile%20and%20Executive%20Bio'
      },
      { id: 'res-5-3', name: 'Confirm delivery and complete career asset handover', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  }
];

export const PROFILE_BUILDING_STAGES: StageGroup[] = [
  {
    id: 1,
    title: 'Stage 1: Profile Baseline Audit & Gap Analysis',
    subtitle: 'Evaluate publications, awards, media presence & professional association standing',
    tasks: [
      { id: 'pro-1-1', name: 'Initial profile evaluation consultation and strategic roadmap', assignedTo: 'Client', status: 'Awaiting Client' },
      { id: 'pro-1-2', name: 'Upload current dossier, publications list, and citation metrics', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Scholar/Citation Dossier', 'Credentials'] },
      { id: 'pro-1-3', name: 'Profile gap analysis report and target criteria milestones', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 2,
    title: 'Stage 2: Scholarly & Media Strategy Roadmap',
    subtitle: 'Position research for trade journals, industry articles, and media features',
    tasks: [
      { 
        id: 'pro-2-1', 
        name: 'Develop targeted media press release and scholarly dissemination roadmap', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started',
        workingDocName: 'Media and Outreach Strategy Dossier.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Media%20and%20Outreach%20Strategy'
      },
      { id: 'pro-2-2', name: 'Draft thought leadership article for professional trade publication', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'pro-2-3', name: 'Client review and approval of publication drafts', assignedTo: 'Client', status: 'Not Started' }
    ]
  },
  {
    id: 3,
    title: 'Stage 3: Professional Associations & Judging Opportunities',
    subtitle: 'Identify senior membership categories, peer-review invitations & conference panels',
    tasks: [
      { id: 'pro-3-1', name: 'Identify peer-review and journal judging invitations in field', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'pro-3-2', name: 'Prepare senior membership applications requiring outstanding achievement', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'pro-3-3', name: 'Submit association applications and track adjudications', assignedTo: 'Client', status: 'Not Started' }
    ]
  },
  {
    id: 4,
    title: 'Stage 4: Strategic Synthesis & Executive Dossier',
    subtitle: 'Consolidate documentary evidence into verified executive portfolio',
    tasks: [
      { 
        id: 'pro-4-1', 
        name: 'Draft comprehensive Executive Profile Synthesis Dossier', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started',
        workingDocName: 'Executive Profile Dossier.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Executive%20Profile%20Dossier'
      },
      { id: 'pro-4-2', name: 'Review evidence index and audit ready documentation', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'pro-4-3', name: 'Client final inspection and milestone signoff', assignedTo: 'Client', status: 'Not Started' }
    ]
  },
  {
    id: 5,
    title: 'Stage 5: Final Portfolio & Career Advisory Handover',
    subtitle: 'Deliver comprehensive career evidence binder and long-term advisory guidance',
    tasks: [
      { id: 'pro-5-1', name: 'Deliver compiled evidence portfolio and verified audit binder', assignedTo: 'Babel Global Team', status: 'Not Started', requiredDocs: ['Profile Portfolio PDF'] },
      { id: 'pro-5-2', name: 'Executive strategy debrief and future milestone advisory', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  }
];

const INITIAL_WORKFLOW_STAGES: StageGroup[] = [
  {
    id: 1,
    title: 'Stage 1: Consultation and Onboarding',
    subtitle: 'Profile assessment, engagement agreement, flexible payment & document collection',
    tasks: [
      { id: 'st1-1', name: 'Initial consultation and intake evaluation', assignedTo: 'Client', status: 'Awaiting Client' },
      { id: 'st1-2', name: 'Upload existing CV and academic degree certificates', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Curriculum Vitae', 'Degree Certificate'] },
      { id: 'st1-3', name: 'Review and sign engagement retainer agreement', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Signed Engagement Agreement'] },
      { id: 'st1-4', name: 'Select payment plan and confirm retainer deposit', assignedTo: 'Client', status: 'Not Started' },
      { id: 'st1-5', name: 'Profile evaluation & evidence checklist approval', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 2,
    title: 'Stage 2: Case Strategy & Recommendation Letters',
    subtitle: 'Proposed endeavor development & individual recommender tracking',
    tasks: [
      { 
        id: 'st2-1', 
        name: 'Review and approve proposed endeavor statement', 
        assignedTo: 'Client', 
        status: 'Not Started', 
        deadline: 'Mar 01, 2026',
        workingDocName: 'Proposed Endeavor & National Importance Statement.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Proposed%20Endeavor%20Statement'
      },
      { id: 'st2-2', name: 'Identify 3-5 independent expert recommenders', assignedTo: 'Client', status: 'Not Started', deadline: 'Mar 08, 2026', requiredDocs: ['Recommender CVs'] },
      { 
        id: 'st2-rec1', 
        name: 'Recommender 1: Independent Expert (Dr. Aris Thorne) - Letter Drafting', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started', 
        deadline: 'Mar 12, 2026', 
        workingDocName: 'Expert Recommendation Letter 1 - Independent Review.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Expert%20Recommendation%20Letter%201'
      },
      { 
        id: 'st2-rec2', 
        name: 'Recommender 2: Collaborative Expert (Elena Rostova) - Letter Drafting', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started', 
        deadline: 'Mar 15, 2026', 
        workingDocName: 'Expert Recommendation Letter 2 - Collaborative Review.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Expert%20Recommendation%20Letter%202'
      },
      { 
        id: 'st2-rec3', 
        name: 'Recommender 3: Academic Reviewer (Prof. David K. Miller) - Letter Drafting', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started', 
        deadline: 'Mar 18, 2026', 
        workingDocName: 'Expert Recommendation Letter 3 - Industry Evaluation.gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Expert%20Recommendation%20Letter%203'
      },
      { id: 'st2-5', name: 'Upload signed recommendation letters on official letterhead', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Signed Recommendation Letters'] },
      { id: 'st2-6', name: 'Staff reviews and approves completed letters', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 3,
    title: 'Stage 3: Forms Preparation',
    subtitle: 'USCIS questionnaires & official form packages (I-140, ETA-9089, G-1145)',
    tasks: [
      { id: 'st3-1', name: 'Client completes simplified USCIS questionnaire', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['USCIS Questionnaire'] },
      { id: 'st3-2', name: 'Transfer data to applicable forms (I-140, ETA-9089)', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'st3-3', name: 'Editorial staff reviews form data and accuracy', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'st3-4', name: 'Client reviews & signs completed petition forms (Form I-140, Form G-1145)', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Signed Form I-140', 'Form G-1145'] }
    ]
  },
  {
    id: 4,
    title: 'Stage 4: Petition Drafting & Review',
    subtitle: 'Legal petition memorandum drafting under Dhanasar 3-Prong framework',
    tasks: [
      { 
        id: 'st4-2', 
        name: 'Draft Petition Memorandum (Dhanasar Prongs 1, 2, 3)', 
        assignedTo: 'Babel Global Team', 
        status: 'Not Started', 
        deadline: 'Mar 25, 2026', 
        requiredDocs: ['Petition Memorandum Draft'],
        workingDocName: 'Petition Memorandum Draft (Dhanasar Prongs 1-3).gdoc',
        workingDocUrl: 'https://docs.google.com/document/create?title=Petition%20Memorandum%20Draft'
      },
      { id: 'st4-3', name: 'Internal Review & Approval', assignedTo: 'Babel Global Team', assignedStaffName: 'Senior Legal Reviewer', status: 'Not Started' },
      { id: 'st4-4', name: 'Provide draft to client for factual review & approval', assignedTo: 'Client', status: 'Not Started' },
      { id: 'st4-5', name: 'Final revisions & petition approval for packaging', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 5,
    title: 'Stage 5: Final Package Preparation',
    subtitle: 'Completed forms, petition letter, exhibit index & supporting exhibits',
    tasks: [
      { id: 'st5-0', name: 'Pay Outstanding Service Balance', assignedTo: 'Client', status: 'Not Started' },
      { id: 'st5-1', name: 'Organize final package & Exhibit PDF Index', assignedTo: 'Babel Global Team', status: 'Not Started', requiredDocs: ['Exhibit Index PDF', 'Compiled Filing Package'] },
      { id: 'st5-2', name: 'Final quality control and signature verification', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'st5-3', name: 'Fee verification and document ordering', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'st5-4', name: 'Package approval', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'st5-5', name: 'Client final filing inspection & authorization', assignedTo: 'Client', status: 'Not Started' },
      { id: 'st5-6', name: 'Submit petition package to USCIS online e-filing portal', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  },
  {
    id: 6,
    title: 'Stage 6: Filing & Follow-up',
    subtitle: 'Online submission package confirmation, receipt notice & tracking',
    tasks: [
      { id: 'st6-1', name: 'USCIS online submission receipt & confirmation tracking', assignedTo: 'Babel Global Team', status: 'Not Started' },
      { id: 'st6-2', name: 'Electronic Receipt Notice (Form I-797C) confirmation', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Form I-797C Notice of Action'] },
      { id: 'st6-3', name: 'USCIS electronic filing fee payment verification', assignedTo: 'Client', status: 'Not Started' },
      { id: 'st6-4', name: 'Upload Form I-797C Receipt Notice upon receipt', assignedTo: 'Client', status: 'Not Started', requiredDocs: ['Form I-797C Notice of Action'] },
      { id: 'st6-5', name: 'Track case status on USCIS online portal', assignedTo: 'Babel Global Team', status: 'Not Started' }
    ]
  }
];

export const sanitizeAndMigrateStageTasks = (groups: StageGroup[], cData?: CaseItem): StageGroup[] => {
  if (!groups || !Array.isArray(groups)) return groups;

  const realRecs: any[] = (cData?.recommenders && cData.recommenders.length > 0) 
    ? cData.recommenders 
    : [];

  return groups.map(group => {
    // Stage 2: Recommenders & Strategy (B2)
    if (group.id === 2) {
      let recIndex = 0;
      const tasks = group.tasks.map(t => {
        if (t.id === 'st2-rec1' || t.id === 'st2-rec2' || t.id === 'st2-rec3' || t.id.startsWith('st2-rec')) {
          if (realRecs.length > recIndex) {
            const rec = realRecs[recIndex];
            recIndex++;
            const relationship = rec.relationship || (recIndex === 1 ? 'Independent Expert' : recIndex === 2 ? 'Collaborative Expert' : 'Academic Reviewer');
            return {
              ...t,
              name: `Recommender ${recIndex}: ${relationship} (${rec.name}) - Letter Drafting`,
              workingDocName: t.workingDocName || `Expert Recommendation Letter ${recIndex} - ${rec.name}.gdoc`
            };
          }
        }
        return t;
      });
      return { ...group, tasks };
    }

    // Stage 3: Forms Preparation (B5: remove blanket blue-ink instruction)
    if (group.id === 3) {
      const tasks = group.tasks.map(t => {
        if (t.id === 'st3-4' || t.name.toLowerCase().includes('blue ink')) {
          return {
            ...t,
            name: 'Client reviews & signs completed petition forms (Form I-140, Form G-1145)'
          };
        }
        return t;
      });
      return { ...group, tasks };
    }

    // Stage 4: Petition Drafting & Review (B3: Rename Internal Review & Approval. Assign actual reviewer)
    if (group.id === 4) {
      const tasks = group.tasks.map(t => {
        if (t.id === 'st4-3' || t.name.toLowerCase().includes('qa reviewer') || t.name.toLowerCase().includes('internal review')) {
          return {
            ...t,
            name: 'Internal Review & Approval',
            assignedTo: 'Babel Global Team' as const,
            assignedStaffName: cData?.assignedReviewer || 'Senior Legal Reviewer'
          };
        }
        return t;
      });
      return { ...group, tasks };
    }

    // Stage 5: Final Package Preparation (B4: online workflow)
    if (group.id === 5) {
      const tasks = group.tasks.map(t => {
        if (t.id === 'st5-5' || t.name.toLowerCase().includes('shipping-address') || t.name.toLowerCase().includes('shipping address')) {
          return {
            ...t,
            name: 'Client final filing inspection & authorization',
            assignedTo: 'Client' as const
          };
        }
        if (t.id === 'st5-6' || t.name.toLowerCase().includes('shipment to uscis')) {
          return {
            ...t,
            name: 'Submit petition package to USCIS online e-filing portal',
            assignedTo: 'Babel Global Team' as const
          };
        }
        return t;
      });
      return { ...group, tasks };
    }

    // Stage 6: Filing & Follow-up (B4: online submission & confirmation tracking)
    if (group.id === 6) {
      const tasks = group.tasks.map(t => {
        if (t.id === 'st6-1' || t.name.toLowerCase().includes('courier intake') || t.name.toLowerCase().includes('package delivery')) {
          return {
            ...t,
            name: 'USCIS online submission receipt & confirmation tracking',
            assignedTo: 'Babel Global Team' as const
          };
        }
        if (t.id === 'st6-2' || t.name.toLowerCase().includes('mailroom processing')) {
          return {
            ...t,
            name: 'Electronic Receipt Notice (Form I-797C) confirmation',
            assignedTo: 'Client' as const,
            requiredDocs: ['Form I-797C Notice of Action']
          };
        }
        return t;
      });
      return { 
        ...group, 
        subtitle: 'Online submission package confirmation, receipt notice & tracking',
        tasks 
      };
    }

    return group;
  });
};

const getInitialStageGroups = (cData?: CaseItem, docsCount: number = 0): StageGroup[] => {
  if (!cData) return INITIAL_WORKFLOW_STAGES;
  const isResume = cData?.petitionCategory === 'Resume Building';
  const isProfile = cData?.petitionCategory === 'Profile Building';
  const targetTemplate = isResume ? RESUME_BUILDING_STAGES : isProfile ? PROFILE_BUILDING_STAGES : INITIAL_WORKFLOW_STAGES;

  // 1. Direct database-persisted workflowTasks if present on caseData
  if ((cData as any)?.workflowTasks && Array.isArray((cData as any).workflowTasks) && (cData as any).workflowTasks.length > 0) {
    return sanitizeAndMigrateStageTasks((cData as any).workflowTasks, cData);
  }

  // 2. Parse from notes if notes contains JSON with workflowTasks
  if (cData.notes) {
    try {
      const parsedNotes = JSON.parse(cData.notes);
      if (parsedNotes?.workflowTasks && Array.isArray(parsedNotes.workflowTasks) && parsedNotes.workflowTasks.length > 0) {
        return parsedNotes.workflowTasks;
      }
    } catch {}
  }

  // 3. Fallback to localStorage if previously stored
  let savedGroups: StageGroup[] | null = null;
  const candidateKeys = [
    cData.id ? `workflow_stage_tasks_${cData.id}` : null,
    cData.caseNumber ? `workflow_stage_tasks_${cData.caseNumber}` : null
  ].filter(Boolean) as string[];

  for (const k of candidateKeys) {
    try {
      const saved = localStorage.getItem(k);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          savedGroups = parsed;
          break;
        }
      }
    } catch (e) {}
  }

  if (savedGroups) {
    return sanitizeAndMigrateStageTasks(savedGroups, cData);
  }

  // 4. Default workflow stages without marking earlier stages complete
  const base = targetTemplate.map(stage => {
    if (stage.id === 1) {
      return {
        ...stage,
        tasks: stage.tasks.map(t => ({
          ...t,
          status: t.id === 'st1-1' ? ('Awaiting Client' as TaskStatus) : ('Not Started' as TaskStatus)
        }))
      };
    }
    return {
      ...stage,
      tasks: stage.tasks.map(t => ({ ...t, status: 'Not Started' as TaskStatus }))
    };
  });

  const hasDocs = docsCount > 0 || Boolean(cData.documentsCount && cData.documentsCount > 0) || (Array.isArray((cData as any).documents) && (cData as any).documents.length > 0);

  let clientCompleted: string[] = [];
  try {
    const savedClient = localStorage.getItem(`completed_client_tasks_${cData.id}`);
    if (savedClient) clientCompleted = JSON.parse(savedClient);
  } catch (e) {}

  return base.map(stage => {
    if (stage.id === 1) {
      return {
        ...stage,
        tasks: stage.tasks.map(t => {
          if (t.id === 'st1-2' && (hasDocs || clientCompleted.includes('st1-2') || clientCompleted.includes('st1-5'))) {
            return { ...t, status: 'Under Review' as TaskStatus };
          }
          if (clientCompleted.includes(t.id)) {
            return { ...t, status: 'Approved/Completed' as TaskStatus };
          }
          return t;
        })
      };
    }
    return stage;
  });
};

interface CaseDetailViewProps {
  caseData: CaseItem;
  documents: CaseDocument[];
  messages: CaseMessage[];
  onBack: () => void;
  onUpdateStage: (caseId: string, newStage: StageId) => Promise<void> | void;
  openAIAssistant: () => void;
  openNewDocModal: () => void;
  openNewRecommenderModal: () => void;
  openResumeBuildingModal?: (caseItem: CaseItem) => void;
  userRole: UserRole;
  currentUser?: { id: string; name: string; email: string; role: UserRole } | null;
  onOpenReviews?: () => void;
  onUpdateDocStatus?: (docId: string, newStatus: any) => Promise<boolean> | void;
  onUpdateCase?: (caseId: string, updates: Partial<CaseItem>) => void;
}

export const CaseDetailView: React.FC<CaseDetailViewProps> = ({
  caseData,
  documents,
  messages: initialMessages,
  onBack,
  onUpdateStage,
  openAIAssistant,
  openNewDocModal,
  openNewRecommenderModal,
  openResumeBuildingModal,
  userRole,
  currentUser = null,
  onOpenReviews,
  onUpdateDocStatus,
  onUpdateCase,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'workflow' | 'documents'>('overview');
  const canManage = userRole !== 'client';
  const isSuperAdmin = userRole === 'superadmin' || userRole === 'admin';
  const [expandedStage, setExpandedStage] = useState<number>(() => caseData?.currentStage || 1);
  const [stageGroups, setStageGroups] = useState<StageGroup[]>(() => getInitialStageGroups(caseData));
  const [previewDoc, setPreviewDoc] = useState<CaseDocument | null>(null);
  const [reviewSubmissionTask, setReviewSubmissionTask] = useState<{ stageId: number; task: any } | null>(null);
  const [openTaskMenuId, setOpenTaskMenuId] = useState<string | null>(null);

  // Local state for freshly fetched recommenders and documents to sync across views
  const [localFreshRecs, setLocalFreshRecs] = useState<Recommender[]>([]);
  const [localFreshDocs, setLocalFreshDocs] = useState<CaseDocument[]>([]);
  const [currentWriter, setCurrentWriter] = useState<string>(() => caseData?.assignedWriter || '');
  const [isEditingWriter, setIsEditingWriter] = useState<boolean>(false);
  const [teamWriters, setTeamWriters] = useState<any[]>([]);

  // Google Drive connected folder representation
  const [driveFolder, setDriveFolder] = useState<ClientDriveFolder>(() => getCaseDriveFolder(caseData));
  // Interactive deadline editing (B1)
  const [editingDeadlineTaskId, setEditingDeadlineTaskId] = useState<string | null>(null);
  const [tempDeadline, setTempDeadline] = useState<string>('');

  // Interactive status dropdown (B1)
  const [openStatusDropdownTaskId, setOpenStatusDropdownTaskId] = useState<string | null>(null);

  // File action dropdown when no doc: Upload / Attach / Create Draft (B1)
  const [openDocActionTaskId, setOpenDocActionTaskId] = useState<string | null>(null);

  // Attach from Drive modal (B1)
  const [attachDriveDocModal, setAttachDriveDocModal] = useState<{ stageId: number; task: StageTaskItem } | null>(null);
  const [selectedDriveFileToAttach, setSelectedDriveFileToAttach] = useState<string>('');

  // Create Draft modal for task (B1)
  const [createDraftTargetTask, setCreateDraftTargetTask] = useState<{ stageId: number; task: StageTaskItem } | null>(null);
  const [newDraftDocTitle, setNewDraftDocTitle] = useState<string>('');

  // Quick file upload for task (B1)
  const [quickUploadTargetTask, setQuickUploadTargetTask] = useState<{ stageId: number; task: StageTaskItem } | null>(null);
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUpdateTaskDeadline = async (stageId: number, taskId: string, newDeadline: string) => {
    let updatedGroups: StageGroup[] = [];
    setStageGroups(prev => {
      updatedGroups = prev.map(group => {
        if (group.id !== stageId) return group;
        return {
          ...group,
          tasks: group.tasks.map(t => {
            if (t.id === taskId) {
              return { ...t, deadline: newDeadline };
            }
            return t;
          })
        };
      });
      return updatedGroups;
    });

    const caseIdentifier = caseData.caseNumber || caseData.id;
    if (caseIdentifier) {
      try {
        await api.patch(`/cases/${caseIdentifier}/workflow-tasks`, { workflowTasks: updatedGroups });
      } catch {}
    }
    try {
      if (caseData?.id) {
        localStorage.setItem(`workflow_stage_tasks_${caseData.id}`, JSON.stringify(updatedGroups));
      }
      if (caseData?.caseNumber) {
        localStorage.setItem(`workflow_stage_tasks_${caseData.caseNumber}`, JSON.stringify(updatedGroups));
      }
      window.dispatchEvent(new CustomEvent('workflow_task_updated', {
        detail: { caseId: caseData.id, caseNumber: caseData.caseNumber, stageId, taskId, newDeadline }
      }));
    } catch {}
  };

  const handleQuickUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !quickUploadTargetTask) return;

    const file = files[0];
    const targetTask = quickUploadTargetTask.task;

    addFileToCaseDrive(caseData, {
      name: file.name,
      size: file.size,
      folder: 'WORK PRODUCT',
      linkedTaskId: targetTask.id,
      linkedTaskTitle: targetTask.name,
      status: 'Verified'
    });

    const updatedDrive = getCaseDriveFolder(caseData);
    setDriveFolder({ ...updatedDrive });

    if (targetTask.status === 'Not Started' || targetTask.status === 'Awaiting Client') {
      handleUpdateTaskStatus(quickUploadTargetTask.stageId, targetTask.id, 'Under Review');
    }

    setQuickUploadTargetTask(null);
    if (quickFileInputRef.current) quickFileInputRef.current.value = '';
    alert(`File "${file.name}" uploaded to Google Drive and attached to task "${targetTask.name}". Evidence is now Under Review.`);
  };

  const handleConfirmAttachDriveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachDriveDocModal || !selectedDriveFileToAttach) return;

    const targetTask = attachDriveDocModal.task;
    attachFileToTask(caseData, selectedDriveFileToAttach, targetTask.id, targetTask.name);

    const updatedDrive = getCaseDriveFolder(caseData);
    setDriveFolder({ ...updatedDrive });

    if (targetTask.status === 'Not Started' || targetTask.status === 'Awaiting Client') {
      handleUpdateTaskStatus(attachDriveDocModal.stageId, targetTask.id, 'Under Review');
    }

    setAttachDriveDocModal(null);
    setSelectedDriveFileToAttach('');
    alert(`Attached file to task "${targetTask.name}".`);
  };

  const handleConfirmCreateDraftForTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createDraftTargetTask || !newDraftDocTitle.trim()) return;

    const targetTask = createDraftTargetTask.task;
    const newDoc = createGoogleDocDraft(caseData, {
      name: newDraftDocTitle.trim(),
      folder: 'WORK PRODUCT',
      linkedTaskId: targetTask.id,
      linkedTaskTitle: targetTask.name
    });

    const updatedDrive = getCaseDriveFolder(caseData);
    setDriveFolder({ ...updatedDrive });

    if (targetTask.status === 'Not Started' || targetTask.status === 'Awaiting Client') {
      handleUpdateTaskStatus(createDraftTargetTask.stageId, targetTask.id, 'Under Review');
    }

    setCreateDraftTargetTask(null);
    setNewDraftDocTitle('');

    if (newDoc.googleDocsUrl) {
      window.open(newDoc.googleDocsUrl, '_blank', 'noopener,noreferrer');
    }
  };


  // Private staff notes (Staff-only notes stay private)
  const [staffNotes, setStaffNotes] = useState<string>(() => {
    const raw = (caseData as any)?.staffNotes ?? caseData?.notes ?? '';
    if (typeof raw === 'string' && raw.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed.staffNotes === 'string') return parsed.staffNotes;
        if (typeof parsed.rawNotes === 'string') return parsed.rawNotes;
        return '';
      } catch {
        return raw;
      }
    }
    return typeof raw === 'string' ? raw : '';
  });
  const [isSavingNotes, setIsSavingNotes] = useState<boolean>(false);

  // Sync drive folder updates
  useEffect(() => {
    const handleDriveUpdate = (e: any) => {
      if (e.detail && (e.detail.caseId === caseData.id || e.detail.caseNumber === caseData.caseNumber)) {
        setDriveFolder(e.detail);
      }
    };
    window.addEventListener('case_drive_updated', handleDriveUpdate);
    return () => window.removeEventListener('case_drive_updated', handleDriveUpdate);
  }, [caseData.id, caseData.caseNumber]);

  const [currentDueDate, setCurrentDueDate] = useState<string>(() => caseData?.targetFilingDate || '');
  const [isEditingDueDate, setIsEditingDueDate] = useState<boolean>(false);

  // Editable Client Metadata (persisted to PUT /clients/:clientId)
  const [clientNameInput, setClientNameInput] = useState<string>(() => caseData?.clientName || '');
  const [isEditingClientName, setIsEditingClientName] = useState<boolean>(false);
  const [clientEmailInput, setClientEmailInput] = useState<string>(() => caseData?.clientEmail || '');
  const [isEditingClientEmail, setIsEditingClientEmail] = useState<boolean>(false);
  const [clientPhoneInput, setClientPhoneInput] = useState<string>(() => (caseData as any)?.clientPhone || (caseData as any)?.client?.phone || '');
  const [isEditingClientPhone, setIsEditingClientPhone] = useState<boolean>(false);
  const [assignedReviewerState, setAssignedReviewerState] = useState<string>(() => caseData?.assignedReviewer || '');
  const [isEditingReviewer, setIsEditingReviewer] = useState<boolean>(false);
  const [autoSaveNotification, setAutoSaveNotification] = useState<string | null>(null);
  const [overviewSaveError, setOverviewSaveError] = useState<string | null>(null);

  const triggerSaveNotification = (msg: string) => {
    setOverviewSaveError(null);
    setAutoSaveNotification(msg);
    setTimeout(() => setAutoSaveNotification(null), 3500);
  };

  const triggerSaveError = (msg: string) => {
    setAutoSaveNotification(null);
    setOverviewSaveError(msg);
  };

  const [currentStatus, setCurrentStatus] = useState<string>(() => {
    const raw = caseData?.status;
    if (raw && raw.toLowerCase() !== 'draft') return raw;
    const stage = Number(caseData?.currentStage);
    if (stage === 6) return 'Completed';
    if (stage === 7) return 'Delivered';
    return 'In Progress';
  });
  const [isEditingStatus, setIsEditingStatus] = useState<boolean>(false);

  useEffect(() => {
    setCurrentWriter(caseData?.assignedWriter || '');
    setAssignedReviewerState(caseData?.assignedReviewer || '');
    setCurrentDueDate(caseData?.targetFilingDate || '');
    setClientNameInput(caseData?.clientName || '');
    setClientEmailInput(caseData?.clientEmail || '');
    setClientPhoneInput((caseData as any)?.clientPhone || (caseData as any)?.client?.phone || '');
    if (caseData?.status) {
      setCurrentStatus(caseData.status === 'Draft' ? 'In Progress' : caseData.status);
    }
    const fetchTeam = async () => {
      try {
        const res = await api.get('/users');
        if (res.success && Array.isArray(res.data)) {
          setTeamWriters(
            res.data.filter(
              (u: any) =>
                u.id &&
                !String(u.id).startsWith('babel-staff-') &&
                u.status !== 'Inactive' &&
                u.role !== 'client'
            )
          );
        }
      } catch (err) {
        console.warn('Failed to load team in CaseDetailView:', err);
      }
    };
    fetchTeam();
  }, [caseData?.id, caseData?.assignedWriter, caseData?.assignedReviewer, caseData?.targetFilingDate, caseData?.status, caseData?.clientName, caseData?.clientEmail]);

  const resolveClientId = () => caseData?.clientId || (caseData as any)?.client?.id || '';

  const handleSaveClientName = async (newName: string) => {
    const val = newName.trim();
    if (!val) return;
    const clientId = resolveClientId();
    if (!clientId) {
      triggerSaveError('Cannot update client name: missing client record ID.');
      return;
    }
    try {
      const res = await api.put(`/clients/${clientId}`, { name: val });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected client name update.');
      }
      setClientNameInput(val);
      setIsEditingClientName(false);
      if (onUpdateCase) onUpdateCase(caseData.id, { clientName: val });
      triggerSaveNotification('✓ Client name saved to database');
    } catch (err: any) {
      setClientNameInput(caseData.clientName || '');
      triggerSaveError(`Failed to save client name: ${err?.message || 'Server error'}`);
    }
  };

  const handleSaveClientEmail = async (newEmail: string) => {
    const val = newEmail.trim();
    if (!val) return;
    const clientId = resolveClientId();
    if (!clientId) {
      triggerSaveError('Cannot update client email: missing client record ID.');
      return;
    }
    try {
      const res = await api.put(`/clients/${clientId}`, { email: val });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected client email update.');
      }
      setClientEmailInput(val);
      setIsEditingClientEmail(false);
      if (onUpdateCase) onUpdateCase(caseData.id, { clientEmail: val });
      triggerSaveNotification('✓ Client email saved to database');
    } catch (err: any) {
      setClientEmailInput(caseData.clientEmail || '');
      triggerSaveError(`Failed to save client email: ${err?.message || 'Server error'}`);
    }
  };

  const handleSaveClientPhone = async (newPhone: string) => {
    const val = newPhone.trim();
    if (!val) return;
    const clientId = resolveClientId();
    if (!clientId) {
      triggerSaveError('Cannot update client phone: missing client record ID.');
      return;
    }
    try {
      const res = await api.put(`/clients/${clientId}`, { phone: val });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected client phone update.');
      }
      setClientPhoneInput(val);
      setIsEditingClientPhone(false);
      if (onUpdateCase) onUpdateCase(caseData.id, { clientPhone: val } as any);
      triggerSaveNotification('✓ Client phone saved to database');
    } catch (err: any) {
      setClientPhoneInput((caseData as any)?.clientPhone || (caseData as any)?.client?.phone || '');
      triggerSaveError(`Failed to save client phone: ${err?.message || 'Server error'}`);
    }
  };

  const handleUpdateAssignedReviewer = async (newReviewer: string) => {
    const prevReviewer = assignedReviewerState;
    setAssignedReviewerState(newReviewer);
    setIsEditingReviewer(false);
    try {
      const res = await api.patch(`/cases/${caseData.id}`, { assignedReviewer: newReviewer || null });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected reviewer update.');
      }
      if (onUpdateCase) onUpdateCase(caseData.id, { assignedReviewer: newReviewer });
      setStageGroups(prev => prev.map(g => {
        if (g.id !== 4) return g;
        return {
          ...g,
          tasks: g.tasks.map(t => {
            if (t.id === 'st4-3' || t.name.includes('Review & Approval')) {
              return { ...t, assignedStaffName: newReviewer };
            }
            return t;
          })
        };
      }));
      triggerSaveNotification(`✓ Assigned reviewer updated to ${newReviewer || 'Unassigned'}`);
    } catch (err: any) {
      setAssignedReviewerState(prevReviewer);
      triggerSaveError(`Failed to update reviewer: ${err?.message || 'Server error'}`);
    }
  };

  const handleUpdateCaseWriter = async (newWriter: string) => {
    const prevWriter = currentWriter;
    setCurrentWriter(newWriter);
    setIsEditingWriter(false);
    try {
      const res = await api.patch(`/cases/${caseData.id}`, { assignedWriter: newWriter || null });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected assigned staff update.');
      }
      if (onUpdateCase) {
        onUpdateCase(caseData.id, { assignedWriter: newWriter });
      }
      window.dispatchEvent(new CustomEvent('case_updated', {
        detail: { caseId: caseData.id, caseNumber: caseData.caseNumber, assignedWriter: newWriter }
      }));
      triggerSaveNotification(`✓ Assigned staff updated to ${newWriter || 'Unassigned'}`);
    } catch (err: any) {
      setCurrentWriter(prevWriter);
      triggerSaveError(`Failed to update assigned staff: ${err?.message || 'Server error'}`);
    }
  };

  const handleUpdateDueDate = async (newDate: string) => {
    const prevDate = currentDueDate;
    setCurrentDueDate(newDate);
    setIsEditingDueDate(false);
    try {
      const res = await api.patch(`/cases/${caseData.id}`, { targetFilingDate: newDate });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected due date update.');
      }
      if (onUpdateCase) {
        onUpdateCase(caseData.id, { targetFilingDate: newDate });
      }
      window.dispatchEvent(new CustomEvent('case_updated', {
        detail: { caseId: caseData.id, caseNumber: caseData.caseNumber, targetFilingDate: newDate }
      }));
      triggerSaveNotification('✓ Target due date saved');
    } catch (err: any) {
      setCurrentDueDate(prevDate);
      triggerSaveError(`Failed to update due date: ${err?.message || 'Server error'}`);
    }
  };

  const handleUpdateCaseStatus = async (newStatus: string) => {
    const prevStatus = currentStatus;
    setCurrentStatus(newStatus);
    setIsEditingStatus(false);
    try {
      const res = await api.patch(`/cases/${caseData.id}`, { status: newStatus });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected status update.');
      }
      if (onUpdateCase) {
        onUpdateCase(caseData.id, { status: newStatus });
      }
      window.dispatchEvent(new CustomEvent('case_updated', {
        detail: { caseId: caseData.id, caseNumber: caseData.caseNumber, status: newStatus }
      }));
      triggerSaveNotification(`✓ Case status updated to ${newStatus}`);
    } catch (err: any) {
      setCurrentStatus(prevStatus);
      triggerSaveError(`Failed to update case status: ${err?.message || 'Server error'}`);
    }
  };

  // Real active team accounts returned by GET /users
  const allStaffAccounts = React.useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string; email: string }>();
    teamWriters.forEach(w => {
      if (w.name) map.set(w.name.toLowerCase(), { id: w.id, name: w.name, role: w.role, email: w.email || '' });
    });
    return Array.from(map.values());
  }, [teamWriters]);

  // Save private staff notes cleanly (backend saveCase merges staffNotes without overwriting workflowTasks)
  const handleSaveStaffNotes = async () => {
    setIsSavingNotes(true);
    setOverviewSaveError(null);
    try {
      const res = await api.patch(`/cases/${caseData.id}`, { notes: staffNotes });
      if (!res || !res.success) {
        throw new Error(res?.error || 'Server rejected notes update.');
      }
      if (onUpdateCase) {
        onUpdateCase(caseData.id, {
          notes: res.data?.notes ?? staffNotes,
          staffNotes
        } as any);
      }
      triggerSaveNotification('✓ Private staff notes saved to database');
    } catch (err: any) {
      triggerSaveError(`Failed to save private staff notes: ${err?.message || 'Server error'}`);
    } finally {
      setIsSavingNotes(false);
    }
  };

  // Active recommenders merging caseData.recommenders + localFreshRecs + client submitted recommenders
  const activeRecommenders = React.useMemo(() => {
    const list: Recommender[] = [
      ...(caseData?.recommenders || []),
      ...localFreshRecs
    ];
    const recMap = new Map<string, Recommender>();
    list.forEach(r => {
      if (r?.name) recMap.set(r.name.toLowerCase().trim(), r);
    });

    // 1. Check if task st2-2 has a submission payload
    const st2 = stageGroups.find(g => g.id === 2);
    const recTask = st2?.tasks.find(t => t.id === 'st2-2');
    if (recTask?.submission?.recommenders && Array.isArray(recTask.submission.recommenders)) {
      recTask.submission.recommenders.forEach((r: any, idx: number) => {
        const key = (r.name || '').toLowerCase().trim();
        if (key && !recMap.has(key)) {
          const newRec: Recommender = {
            id: `client-rec-${idx}-${Date.now()}`,
            caseId: caseData?.id || 'case-1',
            name: r.name,
            title: r.field || 'Independent Expert',
            organization: r.institution || 'Independent Research Institute',
            relationship: r.relationship || 'Independent Expert',
            status: 'Identified',
            cvReceived: true,
            keyContributionsMentioned: ['Attests to candidate original algorithmic contributions', 'Validates substantial merit & national importance']
          };
          recMap.set(key, newRec);
        }
      });
    }

    // 2. Check case-scoped localStorage (NEVER use global master key)
    try {
      const savedRecs = (caseData?.id ? localStorage.getItem(`case_recommenders_${caseData.id}`) : null) || 
                        (caseData?.caseNumber ? localStorage.getItem(`case_recommenders_${caseData.caseNumber}`) : null);
      if (savedRecs) {
        const parsed = JSON.parse(savedRecs);
        if (Array.isArray(parsed)) {
          parsed.forEach((r: any, idx: number) => {
            const key = (r.name || '').toLowerCase().trim();
            if (key && !recMap.has(key)) {
              const newRec: Recommender = {
                id: r.id || `client-rec-saved-${idx}`,
                caseId: caseData?.id || 'case-1',
                name: r.name,
                title: r.field || r.title || 'Independent Expert',
                organization: r.institution || r.organization || 'Independent Research Institute',
                relationship: r.relationship || 'Independent Expert',
                status: (r.status as any) || 'Identified',
                cvReceived: true,
                keyContributionsMentioned: ['Attests to candidate original algorithmic contributions', 'Validates substantial merit & national importance']
              };
              recMap.set(key, newRec);
            }
          });
        }
      }
    } catch {}

    return Array.from(recMap.values());
  }, [caseData?.recommenders, localFreshRecs, stageGroups, caseData?.id, caseData?.caseNumber]);

  React.useEffect(() => {
    const fetchLatestDocs = async () => {
      try {
        const res = await api.get('/documents');
        if (res.success && Array.isArray(res.data)) {
          setLocalFreshDocs(res.data);
        }
      } catch {}
    };

    const handleDocDeleted = (e: any) => {
      const docId = e?.detail?.documentId;
      const docName = e?.detail?.docName;
      const taskId = e?.detail?.taskId;
      if (docId || docName) {
        setLocalFreshDocs(prev => prev.filter(d => d.id !== docId && d.name !== docName));
      }
      if (taskId) {
        setStageGroups(prev => prev.map(st => ({
          ...st,
          tasks: st.tasks.map(t => {
            if (t.id === taskId) {
              const existingDocs = Array.isArray(t.submission?.documents) ? t.submission.documents : [];
              const remainingDocs = existingDocs.filter((d: any) => d.id !== docId && d.name !== docName);
              if (remainingDocs.length > 0) {
                return {
                  ...t,
                  submission: {
                    ...t.submission,
                    docName: remainingDocs[0].name,
                    documents: remainingDocs
                  }
                };
              } else {
                return {
                  ...t,
                  status: 'Awaiting Client' as TaskStatus,
                  submission: undefined
                };
              }
            }
            return t;
          })
        })));
      }
    };

    const fetchLatestRecommenders = async () => {
      const caseIdentifier = caseData?.caseNumber || caseData?.id;
      if (!caseIdentifier) return;
      try {
        const res = await api.get(`/cases/${caseIdentifier}`);
        if (res.success && res.data?.recommenders && Array.isArray(res.data.recommenders)) {
          setLocalFreshRecs(res.data.recommenders);
        }
      } catch (err) {
        console.warn('[CASE DETAIL] Error fetching latest case recommenders:', err);
      }
    };

    // Purge legacy global recommenders storage to prevent cross-client leaks
    try {
      localStorage.removeItem('case_recommenders_master');
    } catch {}

    fetchLatestDocs();
    fetchLatestRecommenders();

    const handleWorkflowSync = () => {
      fetchLatestDocs();
      fetchLatestRecommenders();
    };

    window.addEventListener('document_uploaded', fetchLatestDocs);
    window.addEventListener('workflow_task_updated', handleWorkflowSync);
    window.addEventListener('document_deleted', handleDocDeleted);
    return () => {
      window.removeEventListener('document_uploaded', fetchLatestDocs);
      window.removeEventListener('workflow_task_updated', handleWorkflowSync);
      window.removeEventListener('document_deleted', handleDocDeleted);
    };
  }, [caseData?.id]);

  // Comprehensive active case exhibits combining direct documents prop, caseData.documents, fresh docs, and local storage cache
  const activeCaseDocs = React.useMemo(() => {
    const map = new Map<string, CaseDocument>();

    const isDeleted = (d: CaseDocument) => {
      try {
        const deletedIds: string[] = JSON.parse(localStorage.getItem('deleted_doc_ids') || '[]');
        const deletedNames: string[] = JSON.parse(localStorage.getItem('deleted_doc_names') || '[]');
        return deletedIds.includes(d.id) || (d.name && deletedNames.includes(d.name));
      } catch {
        return false;
      }
    };

    // 1. Case attached docs on case object
    const caseAttachedDocs = Array.isArray((caseData as any)?.documents) ? (caseData as any).documents : [];
    caseAttachedDocs.forEach((d: CaseDocument) => { 
      if (d?.id && !isDeleted(d)) map.set(d.id, d); 
    });

    // 2. Documents passed via props or fresh API fetch — strictly match this case only
    const candidateDocs = [...(documents || []), ...localFreshDocs];
    candidateDocs.forEach((d: CaseDocument) => {
      if (!d?.id || isDeleted(d)) return;
      const matchesCase =
        (Boolean(caseData?.id) && d.caseId === caseData.id) ||
        (Boolean(caseData?.caseNumber) && d.caseId === caseData.caseNumber);

      if (matchesCase) {
        map.set(d.id, d);
      }
    });

    // 3. Case-specific LocalStorage cache items only (never cross-case master cache)
    try {
      const storageKeys = [
        caseData?.id ? `local_case_documents_${caseData.id}` : null,
        caseData?.caseNumber ? `local_case_documents_${caseData.caseNumber}` : null,
      ].filter(Boolean) as string[];

      for (const k of storageKeys) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach((d: CaseDocument) => {
              if (d?.id && !isDeleted(d)) map.set(d.id, d);
            });
          }
        }
      }
    } catch {}

    return Array.from(map.values());
  }, [documents, caseData, localFreshDocs]);

  // Handler to delete a document (from backend, localStorage, and active task submissions)
  const handleDeleteDocument = async (doc: CaseDocument, taskId?: string) => {
    if (!window.confirm(`Are you sure you want to remove document "${doc.name}"?`)) {
      return;
    }

    try {
      if (doc.id && !doc.id.startsWith('mock-') && !doc.id.startsWith('doc-client-')) {
        try {
          await api.delete(`/documents/${doc.id}`);
        } catch (apiErr) {
          console.warn('Backend delete document non-critical error:', apiErr);
        }
      }

      // Add to deleted tracking sets in localStorage
      const deletedIdsRaw = localStorage.getItem('deleted_doc_ids') || '[]';
      const deletedIds: string[] = JSON.parse(deletedIdsRaw);
      if (doc.id && !deletedIds.includes(doc.id)) deletedIds.push(doc.id);
      localStorage.setItem('deleted_doc_ids', JSON.stringify(deletedIds));

      const deletedNamesRaw = localStorage.getItem('deleted_doc_names') || '[]';
      const deletedNames: string[] = JSON.parse(deletedNamesRaw);
      if (doc.name && !deletedNames.includes(doc.name)) deletedNames.push(doc.name);
      localStorage.setItem('deleted_doc_names', JSON.stringify(deletedNames));

      // Remove from all local storage caches
      const candidateDocKeys = [
        'local_case_documents_master',
        caseData?.id ? `local_case_documents_${caseData.id}` : null,
        caseData?.caseNumber ? `local_case_documents_${caseData.caseNumber}` : null,
      ].filter(Boolean) as string[];

      for (const k of candidateDocKeys) {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const list: CaseDocument[] = JSON.parse(raw);
            const filtered = list.filter(d => d.id !== doc.id && d.name !== doc.name);
            localStorage.setItem(k, JSON.stringify(filtered));
          }
        } catch {}
      }

      // Update task submission if attached to a task
      const targetTaskId = taskId || (doc as any).attachedTaskId || reviewSubmissionTask?.task?.id;
      if (targetTaskId) {
        const candidateTaskKeys = [
          'workflow_stage_tasks_master',
          caseData?.id ? `workflow_stage_tasks_${caseData.id}` : null,
          caseData?.caseNumber ? `workflow_stage_tasks_${caseData.caseNumber}` : null,
          caseData?.clientId ? `workflow_stage_tasks_${caseData.clientId}` : null,
          'workflow_stage_tasks_shared',
          'workflow_stage_tasks_latest'
        ].filter(Boolean) as string[];

        for (const k of candidateTaskKeys) {
          try {
            const raw = localStorage.getItem(k);
            if (raw) {
              const stages = JSON.parse(raw);
              if (Array.isArray(stages)) {
                const updatedStages = stages.map((st: any) => ({
                  ...st,
                  tasks: st.tasks.map((t: any) => {
                    if (t.id === targetTaskId) {
                      const existingDocs = Array.isArray(t.submission?.documents) ? t.submission.documents : [];
                      const remainingDocs = existingDocs.filter((d: any) => d.id !== doc.id && d.name !== doc.name);
                      
                      if (remainingDocs.length > 0) {
                        return {
                          ...t,
                          submission: {
                            ...t.submission,
                            docName: remainingDocs[0].name,
                            documents: remainingDocs
                          }
                        };
                      } else {
                        return {
                          ...t,
                          status: 'Awaiting Client',
                          submission: undefined
                        };
                      }
                    }
                    return t;
                  })
                }));
                localStorage.setItem(k, JSON.stringify(updatedStages));
              }
            }
          } catch {}
        }

        // Update stageGroups state
        setStageGroups(prev => prev.map(st => ({
          ...st,
          tasks: st.tasks.map(t => {
            if (t.id === targetTaskId) {
              const existingDocs = Array.isArray(t.submission?.documents) ? t.submission.documents : [];
              const remainingDocs = existingDocs.filter((d: any) => d.id !== doc.id && d.name !== doc.name);
              if (remainingDocs.length > 0) {
                return {
                  ...t,
                  submission: {
                    ...t.submission,
                    docName: remainingDocs[0].name,
                    documents: remainingDocs
                  }
                };
              } else {
                return {
                  ...t,
                  status: 'Awaiting Client' as TaskStatus,
                  submission: undefined
                };
              }
            }
            return t;
          })
        })));
      }

      // Update local state
      setLocalFreshDocs(prev => prev.filter(d => d.id !== doc.id && d.name !== doc.name));

      if (reviewSubmissionTask && reviewSubmissionTask.task?.id === targetTaskId) {
        const remainingReviewDocs = (reviewSubmissionTask.task?.submission?.documents || []).filter(
          (d: any) => d.id !== doc.id && d.name !== doc.name
        );
        if (remainingReviewDocs.length === 0) {
          setReviewSubmissionTask(null);
        } else {
          setReviewSubmissionTask({
            ...reviewSubmissionTask,
            task: {
              ...reviewSubmissionTask.task,
              submission: {
                ...reviewSubmissionTask.task.submission,
                documents: remainingReviewDocs
              }
            }
          });
        }
      }

      // Broadcast deletion to all components
      window.dispatchEvent(new CustomEvent('document_deleted', {
        detail: { documentId: doc.id, docName: doc.name, taskId: targetTaskId }
      }));
      window.dispatchEvent(new CustomEvent('workflow_task_updated', {
        detail: { taskId: targetTaskId }
      }));
      try {
        const bc = new BroadcastChannel('jurisflow_workflow_sync');
        bc.postMessage({ taskId: targetTaskId });
        setTimeout(() => {
          try { bc.close(); } catch {}
        }, 1000);
      } catch {}

    } catch (err) {
      console.error('Error deleting document:', err);
    }
  };

  // Helper to extract rich client submission payload for any task
  const getTaskClientSubmission = (task: any) => {
    // Check if any documents match this task across active case documents or global docs
    let taskDocs = getTaskMatchingDocuments(task, activeCaseDocs);
    if (taskDocs.length === 0 && documents && Array.isArray(documents)) {
      taskDocs = getTaskMatchingDocuments(task, documents);
    }
    if (taskDocs.length === 0 && localFreshDocs.length > 0) {
      taskDocs = getTaskMatchingDocuments(task, localFreshDocs);
    }

    // If task has an existing recorded submission payload:
    if (task?.submission) {
      const sub = { ...task.submission };

      // Ensure documents array is attached if document type or if docName exists or taskDocs matched
      if (!Array.isArray(sub.documents) || sub.documents.length === 0) {
        if (taskDocs.length > 0) {
          sub.documents = taskDocs;
          if (sub.type === 'general') sub.type = 'document';
        } else if (sub.docName) {
          const allDocs = [...activeCaseDocs, ...(documents || []), ...localFreshDocs];
          const found = allDocs.find((d: any) => d.name === sub.docName || (d.name && d.name.toLowerCase().includes(sub.docName.toLowerCase())));
          if (found) {
            sub.documents = [found];
            sub.type = 'document';
          } else {
            sub.documents = [{
              id: `doc-${task.id}`,
              caseId: caseData?.id || 'default',
              name: sub.docName,
              category: task.requiredDocs?.[0] || 'Letters of Recommendation',
              fileSize: '32 KB',
              uploadedBy: caseData?.clientName || 'Client',
              uploadedAt: sub.submittedAt || new Date().toISOString(),
              status: 'Pending Review',
              fileUrl: `/uploads/${sub.docName}`
            }];
            sub.type = 'document';
          }
        }
      }

      // Filter out any documents that were deleted by user
      if (Array.isArray(sub.documents)) {
        try {
          const deletedIds: string[] = JSON.parse(localStorage.getItem('deleted_doc_ids') || '[]');
          const deletedNames: string[] = JSON.parse(localStorage.getItem('deleted_doc_names') || '[]');
          sub.documents = sub.documents.filter((d: any) => 
            !deletedIds.includes(d.id) && !deletedNames.includes(d.name)
          );
        } catch {}
      }

      // If matching documents were found, ensure type is document so document review card renders
      if (taskDocs.length > 0 && (!sub.documents || sub.documents.length === 0)) {
        sub.documents = taskDocs;
        if (sub.type === 'general') sub.type = 'document';
      }

      return sub;
    }

    if (task.id === 'st2-2') {
      let recs: any[] = [];
      try {
        const saved = (caseData?.id ? localStorage.getItem(`case_recommenders_${caseData.id}`) : null) || 
                      (caseData?.caseNumber ? localStorage.getItem(`case_recommenders_${caseData.caseNumber}`) : null);
        if (saved) recs = JSON.parse(saved);
      } catch {}
      if (!recs || recs.length === 0) {
        recs = activeRecommenders.map(r => ({
          name: r.name,
          institution: r.organization,
          relationship: r.relationship,
          field: r.title
        }));
      }
      return {
        type: 'recommenders',
        title: 'Nominated Expert Recommenders Roster',
        submittedAt: new Date().toISOString(),
        recommenders: recs
      };
    }

    if (task.id === 'st2-1') {
      let feedback = 'Approved by client without changes';
      try {
        const saved = localStorage.getItem(`endeavor_feedback_${caseData?.id}`) || localStorage.getItem('endeavor_feedback_master');
        if (saved) feedback = saved;
      } catch {}
      return {
        type: 'endeavor',
        title: 'Review & Approve Proposed Endeavor Statement',
        submittedAt: new Date().toISOString(),
        feedback,
        endeavorStatement: caseData?.dhanasar?.prong1?.endeavorSummary || `Advancing research, software architectures, and engineering innovations in ${caseData?.fieldCategory || 'technology'} to optimize critical systems, drive economic competitiveness, and advance national technological leadership in the United States.`
      };
    }

    if (task.id === 'st5-5') {
      let address = {
        street: '123 Innovation Boulevard, Suite 400',
        city: 'Cambridge',
        state: 'MA',
        zip: '02142',
        phone: (caseData as any)?.clientPhone || '+1 (555) 012-3456'
      };
      try {
        const saved = localStorage.getItem(`shipping_address_${caseData?.id}`) || localStorage.getItem('shipping_address_master');
        if (saved) address = JSON.parse(saved);
      } catch {}
      return {
        type: 'shipping',
        title: 'Confirmed USCIS Physical Filing Address',
        submittedAt: new Date().toISOString(),
        shippingAddress: address
      };
    }

    if (taskDocs.length > 0) {
      return {
        type: 'document',
        title: 'Client Evidence Document Submission',
        submittedAt: taskDocs[0].uploadedAt || new Date().toISOString(),
        documents: taskDocs
      };
    }

    return {
      type: 'general',
      title: task.name,
      submittedAt: new Date().toISOString(),
      note: 'Client completed and submitted this action item for legal staff review.'
    };
  };

  const [messages, setMessages] = useState<CaseMessage[]>(() => {
    return caseData ? initialMessages.filter(m => m.caseId === caseData.id) : [];
  });
  const [newMessageText, setNewMessageText] = useState('');
  
  // Petition builder state
  const [prong1Draft, setProng1Draft] = useState(() => caseData?.dhanasar?.prong1?.endeavorSummary || '');
  const [prong2Draft, setProng2Draft] = useState(() => caseData?.dhanasar?.prong2?.educationTrack || '');
  const [prong3Draft, setProng3Draft] = useState(() => caseData?.dhanasar?.prong3?.uniqueExpertise || '');
  const [isAiGenerating, setIsAiGenerating] = useState(false);

  const isMutatingWorkflowRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    if (caseData?.id) {
      setStageGroups(getInitialStageGroups(caseData, activeCaseDocs.length));
      setExpandedStage(Number(caseData.currentStage) || 1);

      // Periodic background backend polling (10s) — never overwrites in-flight local edits
      const pollBackend = async () => {
        if (isMutatingWorkflowRef.current) return;
        try {
          const identifier = caseData.caseNumber || caseData.id;
          if (!identifier) return;
          const res = await api.get(`/cases/${identifier}`);
          if (isMutatingWorkflowRef.current) return;
          if (res.success && res.data) {
            const workflowTasks = res.data.workflowTasks || (res.data.notes ? (() => {
              try { return JSON.parse(res.data.notes).workflowTasks; } catch { return null; }
            })() : null);

            if (workflowTasks && Array.isArray(workflowTasks) && workflowTasks.length > 0) {
              setStageGroups(workflowTasks);
              const serialized = JSON.stringify(workflowTasks);
              if (caseData.id) localStorage.setItem(`workflow_stage_tasks_${caseData.id}`, serialized);
              if (caseData.caseNumber) localStorage.setItem(`workflow_stage_tasks_${caseData.caseNumber}`, serialized);
            }
          }
        } catch {}
      };

      const handleWorkflowEvent = (e: any) => {
        if (e.detail?.caseId === caseData.id || (e.detail?.caseNumber && e.detail.caseNumber === caseData.caseNumber)) {
          pollBackend();
        }
      };

      window.addEventListener('workflow_task_updated', handleWorkflowEvent);

      let bc: BroadcastChannel | null = null;
      try {
        bc = new BroadcastChannel('jurisflow_workflow_sync');
        bc.onmessage = (msg) => {
          if (msg.data?.caseId === caseData.id || (msg.data?.caseNumber && msg.data.caseNumber === caseData.caseNumber)) {
            pollBackend();
          }
        };
      } catch {}

      const pollInterval = setInterval(pollBackend, 10000);

      return () => {
        window.removeEventListener('workflow_task_updated', handleWorkflowEvent);
        if (bc) bc.close();
        clearInterval(pollInterval);
      };
    }
  }, [caseData?.id, caseData?.caseNumber]);

  if (!caseData) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-500 font-medium text-sm">Loading case details...</p>
        </div>
      </div>
    );
  }

  // Status Badge Helper
  const getTaskStatusBadge = (status: TaskStatus) => {
    switch (status) {
      case 'Approved/Completed':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Approved/Completed
          </span>
        );
      case 'Under Review':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300 flex items-center gap-1">
            <Clock className="w-3 h-3 text-blue-600" />
            Under Review
          </span>
        );
      case 'Awaiting Client':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-300 flex items-center gap-1">
            <AlertCircle className="w-3 h-3 text-purple-600" />
            Awaiting Client
          </span>
        );
      case 'Submitted':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
            <Send className="w-3 h-3 text-amber-600" />
            Submitted
          </span>
        );
      case 'Revision Required':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            Revision Required
          </span>
        );
      case 'Not Applicable':
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600 border border-zinc-300 line-through">
            Not Applicable
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
            Not Started
          </span>
        );
    }
  };

  // Super Admin / Staff Control & Automatic Stage Advancement Handlers
  const handleUpdateTaskStatus = async (stageId: number, taskId: string, newStatus: TaskStatus) => {
    let previousGroups: StageGroup[] = [];
    let updatedGroups: StageGroup[] = [];

    const caseIdentifier = caseData.caseNumber || caseData.id;

    // Enforce backend Stage 4 Review Gate before allowing st4-3 (Internal Review & Approval) completion
    if (taskId === 'st4-3' && newStatus === 'Approved/Completed' && caseIdentifier) {
      try {
        const gateRes = await api.get(`/reviews/gate/${caseIdentifier}`);
        const gatePassed = Boolean(gateRes?.success && (gateRes.data?.allowed || gateRes.data?.approved || gateRes.data?.passed || gateRes.data?.latestStatus === 'Approved'));
        if (!gatePassed) {
          triggerSaveError(
            gateRes?.data?.reason ||
            'Stage 4 Internal Review & Approval must be formally approved in the Reviews Workbench before completing this task or advancing to Stage 5.'
          );
          return;
        }
      } catch (gateErr: any) {
        triggerSaveError(
          gateErr?.message || 'Unable to verify Stage 4 review approval gate. Please complete approval in the Reviews Workbench.'
        );
        return;
      }
    }

    isMutatingWorkflowRef.current = true;
    setStageGroups(prevGroups => {
      previousGroups = prevGroups;
      updatedGroups = prevGroups.map(group => {
        if (group.id !== stageId) return group;
        const approverName = currentUser?.name || currentWriter || 'Staff';
        const approverDate = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const updatedTasks = group.tasks.map(t => {
          if (t.id === taskId) {
            if (newStatus === 'Approved/Completed') {
              return { ...t, status: newStatus, approvedBy: approverName, approvedAt: approverDate };
            }
            return { ...t, status: newStatus };
          }
          return t;
        });
        return { ...group, tasks: updatedTasks };
      });
      return updatedGroups;
    });

    // 1. Direct database persistence via authorized API
    if (caseIdentifier) {
      try {
        const res = await api.patch(`/cases/${caseIdentifier}/workflow-tasks`, {
          workflowTasks: updatedGroups
        });
        if (!res || !res.success) {
          setStageGroups(previousGroups);
          isMutatingWorkflowRef.current = false;
          triggerSaveError(res?.error || 'Failed to persist task status to the server. Please try again.');
          return;
        }
        if (onUpdateCase) {
          onUpdateCase(caseData.id, { workflowTasks: updatedGroups } as any);
        }
      } catch (err: any) {
        setStageGroups(previousGroups);
        isMutatingWorkflowRef.current = false;
        triggerSaveError(err?.message || 'Network error updating workflow task. Please check your connection.');
        return;
      }
    }
    isMutatingWorkflowRef.current = false;

    // 2. Persist to localStorage across all candidate keys
    try {
      const serialized = JSON.stringify(updatedGroups);
      if (caseData?.id) {
        localStorage.setItem(`workflow_stage_tasks_${caseData.id}`, serialized);
        if (caseData.caseNumber) {
          localStorage.setItem(`workflow_stage_tasks_${caseData.caseNumber}`, serialized);
        }
        
        // Keep completed_client_tasks in sync as well
        const clientKey = `completed_client_tasks_${caseData.id}`;
        let clientCompleted: string[] = [];
        const savedClient = localStorage.getItem(clientKey);
        if (savedClient) clientCompleted = JSON.parse(savedClient);

        const clientEquivId = taskId === 'st1-2' ? 'st1-5' : taskId;
        if (newStatus === 'Approved/Completed') {
          if (!clientCompleted.includes(taskId)) clientCompleted.push(taskId);
          if (!clientCompleted.includes(clientEquivId)) clientCompleted.push(clientEquivId);
        } else {
          clientCompleted = clientCompleted.filter(id => id !== taskId && id !== clientEquivId);
        }
        const clientCompletedStr = JSON.stringify(clientCompleted);
        localStorage.setItem(clientKey, clientCompletedStr);
        if (caseData.caseNumber) {
          localStorage.setItem(`completed_client_tasks_${caseData.caseNumber}`, clientCompletedStr);
        }

        // Broadcast to client portal and other tabs immediately
        window.dispatchEvent(new CustomEvent('workflow_task_updated', {
          detail: { caseId: caseData.id, caseNumber: caseData.caseNumber, stageId, taskId, newStatus }
        }));
        try {
          const bc = new BroadcastChannel('jurisflow_workflow_sync');
          bc.postMessage({ caseId: caseData.id, caseNumber: caseData.caseNumber, stageId, taskId, newStatus });
          setTimeout(() => {
            try { bc.close(); } catch {}
          }, 1000);
        } catch {}
      }
    } catch (e) {}

    // Check for automatic stage advancement (only when not blocked by Stage 4 Review Gate)
    const currentGroup = updatedGroups.find(g => g.id === caseData.currentStage);
    if (currentGroup) {
      const isAllDone = currentGroup.tasks.every(t => t.status === 'Approved/Completed' || t.status === 'Not Applicable');
      if (isAllDone && caseData.currentStage < 6) {
        const nextStage = (caseData.currentStage + 1) as StageId;
        try {
          await onUpdateStage(caseData.id, nextStage);
        } catch (stageErr: any) {
          triggerSaveError(stageErr?.message || `Unable to advance to Stage ${nextStage}.`);
        }
      }
    }
  };

  const handleMoveTask = async (stageId: number, index: number, direction: 'up' | 'down') => {
    if (userRole !== 'superadmin') return;
    let previousGroups: StageGroup[] = [];
    let updated: StageGroup[] = [];

    setStageGroups(prevGroups => {
      previousGroups = prevGroups;
      updated = prevGroups.map(group => {
        if (group.id !== stageId) return group;
        const tasks = [...group.tasks];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= tasks.length) return group;
        const temp = tasks[index];
        tasks[index] = tasks[targetIndex];
        tasks[targetIndex] = temp;
        return { ...group, tasks };
      });
      return updated;
    });

    const caseIdentifier = caseData?.caseNumber || caseData?.id;
    if (caseIdentifier) {
      try {
        const res = await api.patch(`/cases/${caseIdentifier}/workflow-tasks`, {
          workflowTasks: updated
        });
        if (!res || !res.success) {
          setStageGroups(previousGroups);
          alert(res?.error || 'Failed to save updated task order on server.');
          return;
        }
      } catch (err: any) {
        setStageGroups(previousGroups);
        alert(err?.message || 'Network error saving task order.');
        return;
      }
    }

    try {
      if (caseData?.id) {
        localStorage.setItem(`workflow_stage_tasks_${caseData.id}`, JSON.stringify(updated));
      }
      if (caseData?.caseNumber) {
        localStorage.setItem(`workflow_stage_tasks_${caseData.caseNumber}`, JSON.stringify(updated));
      }
    } catch (e) {}
  };

  const handleWaiveTask = (stageId: number, taskId: string) => {
    if (userRole !== 'superadmin') return;
    handleUpdateTaskStatus(stageId, taskId, 'Not Applicable');
  };

  const handleUnlockStage = (stageId: number) => {
    if (userRole !== 'superadmin') return;
    onUpdateStage(caseData.id, stageId as StageId);
    setExpandedStage(stageId);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim()) return;

    const contentToSend = newMessageText.trim();
    setNewMessageText('');

    try {
      const resolvedSenderName = currentUser?.name || (userRole === 'client' ? (caseData.clientName || 'Client') : (currentUser?.email || 'Team Member'));
      const res = await api.post('/messages', {
        caseId: caseData.id,
        senderName: resolvedSenderName,
        senderRole: userRole,
        content: contentToSend
      });

      if (res.success && res.data) {
        setMessages(prev => [...prev, res.data]);
      }
    } catch (err: any) {
      triggerSaveError(err?.message || 'Failed to send message.');
    }
  };

  const handleAiRefineProng = (prongNum: number) => {
    setIsAiGenerating(true);
    setTimeout(() => {
      if (prongNum === 1) {
        setProng1Draft(prev => `${prev}\n\n[JurisAI Enhancement]: The proposed endeavor directly supports Executive Order 14028 and the Department of Energy Grid Security Framework by deploying fault-tolerant cryptographic algorithms that shield federal utilities from state-sponsored cyber disruptions.`);
      } else if (prongNum === 2) {
        setProng2Draft(prev => `${prev}\n\n[JurisAI Enhancement]: Candidate ranks in the 99th percentile globally for quantum optimization literature, with 418 citations across IEEE and Physical Review Letters, corroborated by 3 independent letters from Sandia Labs and ETH Zurich.`);
      } else if (prongNum === 3) {
        setProng3Draft(prev => `${prev}\n\n[JurisAI Enhancement]: Requiring PERM labor certification would impose an unworkable 18-month delay, severing cross-institutional research access during an active national infrastructure modernization cycle.`);
      }
      setIsAiGenerating(false);
    }, 1000);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors w-fit cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Case Management</span>
        </button>

        
      </div>

      {/* Case Header Card */}
      <div className="bg-white rounded-xl p-4 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-xs font-mono font-bold text-slate-400">{caseData.caseNumber}</span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${
                caseData.petitionCategory === 'EB-1A'
                  ? 'bg-purple-100 text-purple-800 border-purple-300'
                  : caseData.petitionCategory === 'Resume Building'
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-blue-100 text-blue-800 border-blue-300'
              }`}>
                {caseData.petitionCategory || 'EB-2 NIW'}
              </span>
              
              {caseData.premiumProcessing && (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                  ⚡ Premium Processing ($2,965)
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">{caseData.clientName}</h1>
            <p className="text-xs font-medium text-blue-700 mt-0.5">{caseData.fieldCategory}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <StageBadge stageId={caseData.currentStage} showCategory />
            
          </div>
        </div>

        {/* Case summary rendered in compact header and editable details tab (A2) */}

        {/* Dedicated Resume Building Banner */}
        {caseData.petitionCategory === 'Resume Building' && (
          <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md border border-emerald-700/50">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-800/80 rounded-lg text-emerald-300 shrink-0">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-emerald-200">Dedicated Resume Building Workspace</h4>
                <p className="text-xs text-slate-300">Upload, review, and manage candidate documents required for professional resume building.</p>
              </div>
            </div>
            {openResumeBuildingModal && (
              <button
                onClick={() => openResumeBuildingModal(caseData)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs shrink-0 transition-colors shadow-sm cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>Open Resume Building Interface</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Tabs Navigation: Overview | Tasks & Tracking | Documents & Drafts */}
      <div className="border-b border-slate-200 flex items-center gap-1 sm:gap-2 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview', icon: FileSpreadsheet },
          { id: 'workflow', label: 'Tasks & Tracking', icon: Layers },
          { id: 'documents', label: `Documents & Drafts (${driveFolder.files.length})`, icon: Folder }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 font-semibold text-xs border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'border-blue-600 text-blue-600 bg-blue-50/50'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          Tab 0: Stage-Based Workflow Engine
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'workflow' && (
        <div className="space-y-3">
          

          {/* Stage Accordion */}
          {stageGroups.map((stage) => {
            const isExpanded = expandedStage === stage.id;
            const totalTasks = stage.tasks.length;
            const doneTasks = stage.tasks.filter(t => t.status === 'Approved/Completed' || t.status === 'Not Applicable').length;
            const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
            const isActive = stage.id === caseData.currentStage;
            const isPast = stage.id < caseData.currentStage;
            const isFuture = stage.id > caseData.currentStage;
            const clientTasks = stage.tasks.filter(t => t.assignedTo === 'Client').length;
            const teamTasks = stage.tasks.filter(t => t.assignedTo === 'Babel Global Team').length;
            const remainingTasks = stage.tasks.filter(t => t.status !== 'Approved/Completed' && t.status !== 'Not Applicable').length;

            return (
              <div
                key={stage.id}
                className={`rounded-xl border transition-all overflow-hidden ${
                  isActive
                    ? 'border-blue-400 shadow-md shadow-blue-100'
                    : isPast
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : 'border-slate-200 bg-white'
                }`}
              >
                {/* Stage Header (Collapsible) */}
                <button
                  onClick={() => setExpandedStage(isExpanded ? -1 : stage.id)}
                  className={`w-full flex items-center gap-3 p-4 text-left transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 hover:bg-blue-100/70'
                      : isPast
                      ? 'bg-emerald-50/60 hover:bg-emerald-100/50'
                      : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  {/* Stage Number Badge */}
                  <div className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                    isPast
                      ? 'bg-emerald-500 text-white'
                      : isActive
                      ? 'bg-blue-600 text-white ring-2 ring-blue-200'
                      : 'bg-slate-100 text-slate-400'
                  }`}>
                    {isPast ? <Check className="w-4 h-4" /> : stage.id}
                  </div>

                  {/* Stage Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`font-bold text-sm truncate ${
                        isActive ? 'text-blue-800' : isPast ? 'text-emerald-800' : 'text-slate-700'
                      }`}>
                        {stage.title}
                      </span>
                      {isActive && (
                        <span className="text-[10px] font-extrabold bg-blue-600 text-white px-2 py-0.5 rounded-full shrink-0 animate-pulse">
                          ACTIVE
                        </span>
                      )}
                      {isPast && (
                        <span className="text-[10px] font-extrabold bg-emerald-500 text-white px-2 py-0.5 rounded-full shrink-0">
                          ✓ COMPLETE
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug truncate">{stage.subtitle}</p>
                    {/* Progress bar */}
                    <div className="flex items-center gap-2 mt-1.5">
                      <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            progressPct === 100 ? 'bg-emerald-500' : isActive ? 'bg-blue-500' : 'bg-slate-400'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 font-semibold shrink-0">{doneTasks}/{totalTasks} tasks</span>
                    </div>
                  </div>

                  {/* Right side: stats + chevron */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex gap-3 text-[10px] font-semibold">
                      <span className="text-purple-700 bg-purple-50 border border-purple-200 px-2 py-1 rounded-md">
                        👤 {clientTasks} Client
                      </span>
                      <span className="text-blue-700 bg-blue-50 border border-blue-200 px-2 py-1 rounded-md">
                        🏢 {teamTasks} Team
                      </span>
                      {isActive && remainingTasks > 0 && (
                        <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded-md">
                          ⏳ {remainingTasks} remaining
                        </span>
                      )}
                    </div>
                    {/* Authorized staff can work across stages without repeatedly unlocking */}
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {/* Stage Body (Tasks) */}
                  {/* Add Recommender Letter Task Button for Stage 2 (B2) */}
                  {stage.id === 2 && canManage && (
                    <div className="p-3 bg-blue-50/60 border-b border-blue-100 flex items-center justify-between text-xs">
                      <span className="text-blue-900 font-semibold text-xs">Recommender Letters Tracking ({stage.tasks.filter(t => t.id.startsWith('st2-rec')).length} active letters)</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const nextNum = stage.tasks.filter(t => t.id.startsWith('st2-rec')).length + 1;
                          const newTaskId = `st2-rec${nextNum}-${Date.now()}`;
                          const newTask: StageTaskItem = {
                            id: newTaskId,
                            name: `Recommender ${nextNum}: Letter Drafting`,
                            assignedTo: 'Babel Global Team',
                            assignedStaffName: currentWriter || 'Unassigned',
                            status: 'Not Started',
                            deadline: currentDueDate || undefined,
                            workingDocName: `Expert Recommendation Letter ${nextNum}.gdoc`
                          };
                          let prevGroups: StageGroup[] = [];
                          let nextGroups: StageGroup[] = [];
                          isMutatingWorkflowRef.current = true;
                          setStageGroups(prev => {
                            prevGroups = prev;
                            nextGroups = prev.map(g => g.id === 2 ? { ...g, tasks: [...g.tasks, newTask] } : g);
                            return nextGroups;
                          });
                          try {
                            const caseIdentifier = caseData.caseNumber || caseData.id;
                            const res = await api.patch(`/cases/${caseIdentifier}/workflow-tasks`, {
                              workflowTasks: nextGroups
                            });
                            if (!res || !res.success) {
                              setStageGroups(prevGroups);
                              triggerSaveError(res?.error || 'Failed to save new recommender task.');
                              return;
                            }
                            if (onUpdateCase) {
                              onUpdateCase(caseData.id, { workflowTasks: nextGroups } as any);
                            }
                            triggerSaveNotification(`Added Recommender ${nextNum} letter drafting task`);
                          } catch (err: any) {
                            setStageGroups(prevGroups);
                            triggerSaveError(err?.message || 'Failed to save new recommender task.');
                          } finally {
                            isMutatingWorkflowRef.current = false;
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Recommender Letter Task</span>
                      </button>
                    </div>
                  )}
                  
                {isExpanded && (
                  <div className="border-t border-slate-100 divide-y divide-slate-100">
                    {stage.tasks.map((task, taskIdx) => {
                      const isNA = task.status === 'Not Applicable';
                      const isDone = task.status === 'Approved/Completed';
                      const isSubmitted = task.status === 'Submitted' || task.status === 'Under Review';
                      const isAwaiting = task.status === 'Awaiting Client';
                      const isRevision = task.status === 'Revision Required';
                      const canManage = userRole === 'superadmin' || userRole === 'admin' || userRole === 'writer' || userRole === 'reviewer';

                      // Find matching Google Drive working docs or uploaded files
                      const driveMatching = (driveFolder?.files || []).filter(f => 
                        f.linkedTaskId === task.id || (task.id === 'st1-2' && f.name.includes('10 (2).pdf'))
                      );
                      const taskDocs = getTaskMatchingDocuments(task, activeCaseDocs);
                      const combinedDocs = [
                        ...driveMatching.map(d => ({
                          id: d.id,
                          name: d.name,
                          fileSize: d.fileSize,
                          isDrive: true,
                          googleDocsUrl: d.googleDocsUrl
                        })),
                        ...taskDocs.filter(td => !driveMatching.some(dm => dm.name.toLowerCase() === td.name.toLowerCase()))
                      ];

                      const workingDoc = task.workingDocUrl ? {
                        name: task.workingDocName || 'Working Google Doc',
                        url: task.workingDocUrl,
                        isGoogleDoc: true
                      } : combinedDocs.length > 0 ? {
                        name: combinedDocs[0].name,
                        url: (combinedDocs[0] as any).googleDocsUrl,
                        isGoogleDoc: Boolean((combinedDocs[0] as any).googleDocsUrl),
                        docObj: combinedDocs[0]
                      } : null;

                      const isReviewTask = task.id === 'st4-3' || task.name.toLowerCase().includes('qa reviewer') || task.name.toLowerCase().includes('legal signoff') || task.name.toLowerCase().includes('internal review');
                      const assignedPersonName = task.assignedTo === 'Client' 
                        ? (caseData.clientName || 'Client') 
                        : (isReviewTask 
                            ? (task.assignedStaffName || caseData.assignedReviewer || 'Unassigned')
                            : (task.assignedStaffName || currentWriter || 'Unassigned'));

                      const taskDeadline = task.deadline || (task.assignedTo === 'Babel Global Team' ? (currentDueDate ? `${formatDueDate(currentDueDate)} (Inherited)` : 'No deadline') : 'No deadline');

                      return (
                        <div
                          key={task.id}
                          className={`px-4 py-3.5 transition-all ${
                            isNA
                              ? 'opacity-50 bg-zinc-50'
                              : isSubmitted
                              ? 'bg-amber-50/70 border-l-4 border-l-amber-500 shadow-2xs'
                              : isAwaiting
                              ? 'bg-purple-50/40 border-l-4 border-l-purple-400'
                              : isRevision
                              ? 'bg-rose-50/40 border-l-4 border-l-rose-400'
                              : isDone
                              ? 'bg-emerald-50/30'
                              : 'bg-white hover:bg-slate-50/80'
                          }`}
                        >
                          {/* 5-Column Grid: Task | Assigned To | Due Date | Status | Open Document */}
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                            
                            {/* Col 1: Task (Name, details, attachments) - 5 cols */}
                            <div className="lg:col-span-5 min-w-0">
                              <div className="flex items-start gap-2">
                                <span className={`font-semibold text-xs text-slate-800 leading-snug ${isNA ? 'line-through text-slate-400' : ''}`}>
                                  {task.name}
                                </span>
                                {isSubmitted && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-200 text-amber-900 border border-amber-300 shrink-0 animate-pulse">
                                    Action Submitted
                                  </span>
                                )}
                              </div>

                              {task.requiredDocs && task.requiredDocs.length > 0 && (
                                <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500">
                                  <FileText className="w-2.5 h-2.5 text-slate-400" />
                                  <span className="truncate">Required: {task.requiredDocs.join(', ')}</span>
                                </div>
                              )}

                              {/* Attached Drive / Evidence Docs */}
                              {combinedDocs.length > 0 && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                                    <Paperclip className="w-2.5 h-2.5 text-blue-600" />
                                    Files ({combinedDocs.length}):
                                  </span>
                                  {combinedDocs.map(doc => (
                                    <span
                                      key={doc.id}
                                      onClick={() => {
                                        if ((doc as any).googleDocsUrl) window.open((doc as any).googleDocsUrl, '_blank');
                                        else setPreviewDoc(doc as any);
                                      }}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[10px] text-blue-800 font-medium cursor-pointer transition-colors"
                                      title={doc.name}
                                    >
                                      <FileText className="w-2.5 h-2.5 text-blue-600" />
                                      <span className="max-w-[120px] truncate">{doc.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Col 2: Assigned To - 2 cols */}
                            <div className="lg:col-span-2">
                              <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider mb-0.5 lg:hidden">Assigned To</span>
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border bg-slate-50 border-slate-200">
                                <span className={`w-2 h-2 rounded-full ${task.assignedTo === 'Client' ? 'bg-purple-500' : 'bg-blue-600'}`} />
                                <span className="text-slate-700 truncate max-w-[130px]" title={assignedPersonName}>
                                  {assignedPersonName}
                                </span>
                              </div>
                            </div>

                            {/* Col 3: Due Date - 2 cols (B1: Real deadline & click-to-edit) */}
                            <div className="lg:col-span-2">
                              <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider mb-0.5 lg:hidden">Due Date</span>
                              {canManage && editingDeadlineTaskId === task.id ? (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    autoFocus
                                    value={tempDeadline}
                                    onChange={(e) => setTempDeadline(e.target.value)}
                                    placeholder="e.g. Mar 15, 2026"
                                    className="w-28 text-xs font-semibold px-2 py-0.5 border border-blue-500 rounded bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleUpdateTaskDeadline(stage.id, task.id, tempDeadline);
                                      setEditingDeadlineTaskId(null);
                                    }}
                                    className="text-[10px] bg-blue-600 text-white px-1.5 py-0.5 rounded font-bold cursor-pointer hover:bg-blue-700"
                                  >
                                    ✓
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingDeadlineTaskId(null)}
                                    className="text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <div 
                                  onClick={() => {
                                    if (canManage) {
                                      setEditingDeadlineTaskId(task.id);
                                      setTempDeadline(task.deadline || (task.assignedTo === 'Babel Global Team' ? currentDueDate : 'Case Target') || 'Mar 15, 2026');
                                    }
                                  }}
                                  className={`flex items-center gap-1.5 text-xs text-slate-600 font-medium ${canManage ? 'cursor-pointer hover:text-blue-600 group' : ''}`}
                                  title={canManage ? "Click to customize task deadline" : undefined}
                                >
                                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 group-hover:text-blue-500" />
                                  <span className="font-semibold text-slate-700 group-hover:underline">{taskDeadline}</span>
                                  {canManage && <Edit3 className="w-2.5 h-2.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />}
                                </div>
                              )}
                            </div>

                            {/* Col 4: Status - 2 cols (B1: In-place editable status dropdown) */}
                            <div className="lg:col-span-2 relative">
                              <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider mb-0.5 lg:hidden">Status</span>
                              {canManage ? (
                                <div className="relative inline-block">
                                  <button
                                    type="button"
                                    onClick={() => setOpenStatusDropdownTaskId(openStatusDropdownTaskId === task.id ? null : task.id)}
                                    className="cursor-pointer group flex items-center gap-1"
                                    title="Click to change task status"
                                  >
                                    {getTaskStatusBadge(task.status)}
                                    <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-700 transition-colors" />
                                  </button>

                                  {openStatusDropdownTaskId === task.id && (
                                    <>
                                      <div 
                                        className="fixed inset-0 z-40" 
                                        onClick={() => setOpenStatusDropdownTaskId(null)} 
                                      />
                                      <div className="absolute left-0 top-full mt-1 w-44 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs animate-in fade-in">
                                        <div className="px-3 py-1 border-b border-slate-100 font-bold text-[9px] text-slate-400 uppercase tracking-wider">
                                          Change Status
                                        </div>
                                        {[
                                          'Not Started',
                                          'Awaiting Client',
                                          'Submitted',
                                          'Under Review',
                                          'Revision Required',
                                          'Approved/Completed',
                                          'Not Applicable'
                                        ].map((st) => (
                                          <button
                                            key={st}
                                            type="button"
                                            onClick={() => {
                                              setOpenStatusDropdownTaskId(null);
                                              handleUpdateTaskStatus(stage.id, task.id, st as TaskStatus);
                                            }}
                                            className={`w-full text-left px-3 py-1.5 text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                                              task.status === st ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-700'
                                            }`}
                                          >
                                            <span>{st}</span>
                                            {task.status === st && <Check className="w-3.5 h-3.5 text-blue-600" />}
                                          </button>
                                        ))}
                                      </div>
                                    </>
                                  )}

                                  {(task as any).approvedBy && (
                                    <span className="text-[10px] text-emerald-700 font-medium block mt-0.5 leading-tight truncate" title={`Approved by ${(task as any).approvedBy} on ${(task as any).approvedAt}`}>
                                      ✓ Approved by {(task as any).approvedBy}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div>
                                  {getTaskStatusBadge(task.status)}
                                  {(task as any).approvedBy && (
                                    <span className="text-[10px] text-emerald-700 font-medium block mt-0.5 leading-tight truncate">
                                      ✓ Approved by {(task as any).approvedBy}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Col 5: Open Document & File Actions (B1: No document? Offer Upload / Attach / Create Draft) */}
                            <div className="lg:col-span-1 flex items-center justify-end gap-1.5 relative">
                              {workingDoc ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (workingDoc.url) {
                                      window.open(workingDoc.url, '_blank');
                                    } else if ((workingDoc as any).docObj) {
                                      setPreviewDoc((workingDoc as any).docObj);
                                    } else {
                                      setActiveTab('documents');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-all shrink-0"
                                  title={`Open ${workingDoc.name} in Google Docs / Drive`}
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Open Doc</span>
                                </button>
                              ) : (
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() => setOpenDocActionTaskId(openDocActionTaskId === task.id ? null : task.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer transition-all shrink-0 border border-slate-200"
                                    title="No document attached. Click to Upload, Attach from Drive, or Create Draft."
                                  >
                                    <Folder className="w-3 h-3 text-slate-500" />
                                    <span>Drive</span>
                                    <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                                  </button>

                                  {/* B1: Popover offering Upload / Attach / Create Draft */}
                                  {openDocActionTaskId === task.id && (
                                    <>
                                      <div 
                                        className="fixed inset-0 z-40" 
                                        onClick={() => setOpenDocActionTaskId(null)} 
                                      />
                                      <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs animate-in fade-in">
                                        <div className="px-3 py-1 border-b border-slate-100 font-bold text-[10px] text-slate-400 uppercase tracking-wider">
                                          Add Document to Task
                                        </div>

                                        {/* 1. Upload File */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenDocActionTaskId(null);
                                            setQuickUploadTargetTask({ stageId: stage.id, task });
                                            quickFileInputRef.current?.click();
                                          }}
                                          className="w-full text-left px-3 py-2 hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                                        >
                                          <Upload className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                          <div>
                                            <span className="block text-xs">Upload File</span>
                                            <span className="block text-[10px] text-slate-400 font-normal">Upload & link to this task</span>
                                          </div>
                                        </button>

                                        {/* 2. Attach Existing File from Drive */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenDocActionTaskId(null);
                                            setAttachDriveDocModal({ stageId: stage.id, task });
                                          }}
                                          className="w-full text-left px-3 py-2 hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                                        >
                                          <Paperclip className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                          <div>
                                            <span className="block text-xs">Attach from Drive</span>
                                            <span className="block text-[10px] text-slate-400 font-normal">Pick existing file in client folder</span>
                                          </div>
                                        </button>

                                        {/* 3. Create Google Doc Draft */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenDocActionTaskId(null);
                                            setCreateDraftTargetTask({ stageId: stage.id, task });
                                            setNewDraftDocTitle(`${task.name} Draft`);
                                          }}
                                          className="w-full text-left px-3 py-2 hover:bg-blue-50 text-slate-800 hover:text-blue-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                                        >
                                          <FilePlus className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                          <div>
                                            <span className="block text-xs">Create Draft (.gdoc)</span>
                                            <span className="block text-[10px] text-slate-400 font-normal">New Google Doc live draft</span>
                                          </div>
                                        </button>

                                        <div className="border-t border-slate-100 my-1" />

                                        {/* 4. Open in Drive */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenDocActionTaskId(null);
                                            setActiveTab('documents');
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-600 font-medium flex items-center gap-2 cursor-pointer"
                                        >
                                          <Folder className="w-3.5 h-3.5 text-slate-400" />
                                          <span>Browse Drive Subfolders</span>
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}

                              {/* Administrator Action Menu (•••) */}
                              {canManage && (
                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() => setOpenTaskMenuId(openTaskMenuId === task.id ? null : task.id)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                    title="Administrator task options"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>

                                  {openTaskMenuId === task.id && (
                                    <>
                                      <div 
                                        className="fixed inset-0 z-40" 
                                        onClick={() => setOpenTaskMenuId(null)} 
                                      />
                                      <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs">
                                        <div className="px-3 py-1 border-b border-slate-100 font-bold text-[10px] text-slate-400 uppercase tracking-wider">
                                          Admin Controls
                                        </div>

                                        {/* Review submission if client submitted */}
                                        {isSubmitted && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenTaskMenuId(null);
                                              setReviewSubmissionTask({ stageId: stage.id, task });
                                            }}
                                            className="w-full text-left px-3 py-1.5 hover:bg-purple-50 text-purple-700 font-semibold flex items-center gap-2 cursor-pointer"
                                          >
                                            <Eye className="w-3.5 h-3.5" />
                                            <span>Review Submission</span>
                                          </button>
                                        )}

                                        {/* Quick Approve */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenTaskMenuId(null);
                                            handleUpdateTaskStatus(stage.id, task.id, 'Approved/Completed');
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-2 cursor-pointer"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Approve Task</span>
                                        </button>

                                        {/* Request Revision */}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenTaskMenuId(null);
                                            handleUpdateTaskStatus(stage.id, task.id, 'Revision Required');
                                          }}
                                          className="w-full text-left px-3 py-1.5 hover:bg-rose-50 text-rose-700 font-semibold flex items-center gap-2 cursor-pointer"
                                        >
                                          <AlertCircle className="w-3.5 h-3.5" />
                                          <span>Request Revision</span>
                                        </button>

                                        {/* Request Action from client */}
                                        {task.assignedTo === 'Client' && task.status === 'Not Started' && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenTaskMenuId(null);
                                              handleUpdateTaskStatus(stage.id, task.id, 'Awaiting Client');
                                            }}
                                            className="w-full text-left px-3 py-1.5 hover:bg-purple-50 text-purple-700 font-semibold flex items-center gap-2 cursor-pointer"
                                          >
                                            <Send className="w-3.5 h-3.5" />
                                            <span>Request Client Action</span>
                                          </button>
                                        )}

                                        {/* Super Admin Reorder */}
                                        {userRole === 'superadmin' && (
                                          <>
                                            <div className="border-t border-slate-100 my-1" />
                                            <button
                                              type="button"
                                              disabled={taskIdx === 0}
                                              onClick={() => {
                                                setOpenTaskMenuId(null);
                                                handleMoveTask(stage.id, taskIdx, 'up');
                                              }}
                                              className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700 font-medium flex items-center gap-2 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                            >
                                              <ArrowUp className="w-3.5 h-3.5 text-slate-500" />
                                              <span>Move Up ▲</span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={taskIdx === stage.tasks.length - 1}
                                              onClick={() => {
                                                setOpenTaskMenuId(null);
                                                handleMoveTask(stage.id, taskIdx, 'down');
                                              }}
                                              className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-700 font-medium flex items-center gap-2 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                                            >
                                              <ArrowDown className="w-3.5 h-3.5 text-slate-500" />
                                              <span>Move Down ▼</span>
                                            </button>
                                            
                                            {/* Waive / Not Applicable */}
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenTaskMenuId(null);
                                                if (isNA) {
                                                  handleUpdateTaskStatus(stage.id, task.id, 'Not Started');
                                                } else {
                                                  handleWaiveTask(stage.id, task.id);
                                                }
                                              }}
                                              className="w-full text-left px-3 py-1.5 hover:bg-amber-50 text-amber-700 font-medium flex items-center gap-2 cursor-pointer"
                                            >
                                              <Slash className="w-3.5 h-3.5 text-amber-600" />
                                              <span>{isNA ? 'Restore Task' : 'Mark Not Applicable (Waive)'}</span>
                                            </button>
                                          </>
                                        )}
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          Tab 1: Overview
          client, case type, assigned staff, due date, status, private staff notes
          ───────────────────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {/* Case Information & Assignments (A1, A2, A3, A4, A5) */}
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-800 text-sm">Client Information & Core Metadata</h3>
                  <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-bold">{caseData.caseNumber}</span>
                </div>
                <div className="flex items-center gap-2">
                  {autoSaveNotification ? (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full animate-in fade-in flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{autoSaveNotification}</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-medium">Auto-save active</span>
                  )}
                  {(userRole === 'admin' || userRole === 'superadmin') && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (isEditingClientName) await handleSaveClientName(clientNameInput);
                        if (isEditingClientEmail) await handleSaveClientEmail(clientEmailInput);
                        if (isEditingClientPhone) await handleSaveClientPhone(clientPhoneInput);
                        await handleSaveStaffNotes();
                      }}
                      disabled={isSavingNotes}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      {isSavingNotes ? 'Saving...' : 'Save Changes'}
                    </button>
                  )}
                </div>
              </div>

              {overviewSaveError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-2">
                  <span>{overviewSaveError}</span>
                  <button type="button" onClick={() => setOverviewSaveError(null)} className="text-rose-500 hover:text-rose-800 font-bold cursor-pointer">×</button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                {/* 1. Client Name (Editable - A5) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Client Name</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button
                        type="button"
                        onClick={() => setIsEditingClientName(!isEditingClientName)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingClientName ? 'Cancel' : 'Edit'}
                      </button>
                    )}
                  </div>
                  {isEditingClientName ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={clientNameInput}
                        onChange={(e) => setClientNameInput(e.target.value)}
                        className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-bold text-slate-900 focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveClientName(clientNameInput)}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold px-2 py-1.5 rounded cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <span className="font-bold text-slate-900 text-sm block truncate">{caseData.clientName || 'Client'}</span>
                  )}
                </div>

                {/* 2. Client Email (Editable - A5) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Client Email</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button
                        type="button"
                        onClick={() => setIsEditingClientEmail(!isEditingClientEmail)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingClientEmail ? 'Cancel' : 'Edit'}
                      </button>
                    )}
                  </div>
                  {isEditingClientEmail ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="email"
                        value={clientEmailInput}
                        onChange={(e) => setClientEmailInput(e.target.value)}
                        className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-medium text-slate-900 focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveClientEmail(clientEmailInput)}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold px-2 py-1.5 rounded cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <span className="font-medium text-slate-800 break-all block truncate">{caseData.clientEmail || 'client@example.com'}</span>
                  )}
                </div>

                {/* 3. WhatsApp / Phone Number (Editable - A5) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">WhatsApp / Phone</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button
                        type="button"
                        onClick={() => setIsEditingClientPhone(!isEditingClientPhone)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingClientPhone ? 'Cancel' : 'Edit'}
                      </button>
                    )}
                  </div>
                  {isEditingClientPhone ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="tel"
                        value={clientPhoneInput}
                        onChange={(e) => setClientPhoneInput(e.target.value)}
                        className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-medium text-slate-900 focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveClientPhone(clientPhoneInput)}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold px-2 py-1.5 rounded cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <span className="font-medium text-slate-800 block truncate">{clientPhoneInput || 'Not provided'}</span>
                  )}
                </div>

                {/* 4. Case Type / Service */}
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-0.5">Service Category</span>
                  <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded border border-blue-200 inline-block">
                    {caseData.petitionCategory || 'EB-2 NIW'}
                  </span>
                </div>

                {/* 5. Assigned Writer / Drafter (A3: Google Workspace active Babel staff) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Assigned Staff</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button 
                        type="button"
                        onClick={() => setIsEditingWriter(!isEditingWriter)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingWriter ? 'Cancel' : 'Change Staff'}
                      </button>
                    )}
                  </div>
                  {isEditingWriter ? (
                    <select
                      value={currentWriter}
                      onChange={(e) => handleUpdateCaseWriter(e.target.value)}
                      className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Unassigned</option>
                      {allStaffAccounts.map(w => (
                        <option key={w.id} value={w.name}>
                          {w.name} ({w.role})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`font-bold block truncate ${currentWriter && currentWriter !== 'Unassigned' ? 'text-blue-700' : 'text-slate-400 italic'}`}>
                      {currentWriter || 'Unassigned'}
                    </span>
                  )}
                </div>

                {/* 6. Assigned Reviewer (A3 / B3: Google Workspace active reviewer) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Assigned Reviewer</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button 
                        type="button"
                        onClick={() => setIsEditingReviewer(!isEditingReviewer)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingReviewer ? 'Cancel' : 'Change'}
                      </button>
                    )}
                  </div>
                  {isEditingReviewer ? (
                    <select
                      value={assignedReviewerState}
                      onChange={(e) => handleUpdateAssignedReviewer(e.target.value)}
                      className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Unassigned</option>
                      {allStaffAccounts.filter(s => s.role === 'reviewer' || s.role === 'admin' || s.role === 'superadmin').map(w => (
                        <option key={w.id} value={w.name}>
                          {w.name} ({w.role})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`font-bold block truncate ${assignedReviewerState ? 'text-slate-800' : 'text-slate-400 italic'}`}>
                      {assignedReviewerState || 'Unassigned'}
                    </span>
                  )}
                </div>

                {/* 7. Target Due Date */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Target Due Date</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button 
                        type="button"
                        onClick={() => setIsEditingDueDate(!isEditingDueDate)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingDueDate ? 'Cancel' : 'Change Date'}
                      </button>
                    )}
                  </div>
                  {isEditingDueDate ? (
                    <input
                      type="date"
                      value={currentDueDate}
                      onChange={(e) => handleUpdateDueDate(e.target.value)}
                      className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                    />
                  ) : (
                    <span className="font-medium text-slate-800 block">{formatDueDate(currentDueDate) || 'No deadline'}</span>
                  )}
                </div>

                {/* 8. Consistent Case Status (A4: In Progress, Completed, Delivered, Archived) */}
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Case Status</span>
                    {(userRole === 'admin' || userRole === 'superadmin') && (
                      <button 
                        type="button"
                        onClick={() => setIsEditingStatus(!isEditingStatus)}
                        className="text-[10px] text-blue-600 font-bold hover:underline cursor-pointer"
                      >
                        {isEditingStatus ? 'Cancel' : 'Change Status'}
                      </button>
                    )}
                  </div>
                  {isEditingStatus ? (
                    <select
                      value={currentStatus === 'Draft' ? 'In Progress' : currentStatus}
                      onChange={(e) => handleUpdateCaseStatus(e.target.value)}
                      className="w-full text-xs p-1.5 bg-white border border-blue-400 rounded font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Archived">Archived</option>
                    </select>
                  ) : (
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      currentStatus === 'Completed'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : currentStatus === 'Delivered'
                        ? 'bg-purple-50 text-purple-700 border border-purple-200'
                        : currentStatus === 'Archived'
                        ? 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}>
                      {currentStatus === 'Draft' ? 'In Progress' : currentStatus}
                    </span>
                  )}
                </div>

                {/* 9. Field / Area of Expertise (A5: kept separate from Proposed Endeavor) */}
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-0.5">Field / Area of Expertise</span>
                  <span className="font-semibold text-slate-800 block truncate leading-snug">
                    {caseData.currentField || caseData.fieldCategory || 'Artificial Intelligence & Systems'}
                  </span>
                </div>

                {/* 10. Proposed Endeavor (A5: Only shown when relevant for EB-2 NIW) */}
                {caseData.petitionCategory === 'EB-2 NIW' && (
                  <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold mb-0.5">
                      Proposed Endeavor Statement (Dhanasar Prong 1)
                    </span>
                    <p className="font-medium text-slate-800 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                      {caseData.dhanasar?.prong1?.endeavorSummary || caseData.fieldCategory || 'No proposed endeavor statement recorded yet.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Private Staff Notes (A5: Staff-only, strictly inaccessible to clients) */}
            {userRole !== 'client' && (
              <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-600" />
                    <h3 className="font-bold text-slate-800 text-sm">Private Staff Notes</h3>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-200">
                      Staff-Only • Hidden From Client
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveStaffNotes}
                    disabled={isSavingNotes}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
                  >
                    {isSavingNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>
                <textarea
                  value={staffNotes}
                  onChange={(e) => setStaffNotes(e.target.value)}
                  rows={3}
                  placeholder="Internal case notes for team review."
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-normal leading-relaxed"
                />
              </div>
            )}
          </div>

          {/* Right Sidebar: Google Workspace & Access Permissions */}
          <div className="space-y-4">
            <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider text-slate-500">
                Google Workspace & Drive Access
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase">Connected Google Drive Folder</span>
                  <span className="font-bold text-slate-900 block truncate">{driveFolder.folderName}</span>
                  <div className="flex items-center gap-1.5 text-emerald-600 font-semibold text-[11px] pt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Status: Connected ({driveFolder.subfolders.length} subfolders)</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase">Assigned Staff Drive Permission</span>
                  <span className="font-bold text-blue-700 block">{currentWriter || 'Unassigned'}</span>
                  <span className="text-[11px] text-slate-500 block">Permission: Editor in Babel Drive</span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase">Client Portal Sharing</span>
                  <span className="font-bold text-slate-800 block truncate">{caseData.clientEmail || 'client@example.com'}</span>
                  <span className="text-[11px] text-slate-500 block">Permission: Viewer / Submissions Contributor</span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('documents')}
                  className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-lg transition-colors cursor-pointer text-center flex items-center justify-center gap-1"
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>Open Documents & Drafts Folder</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Documents & Drafts (Integrated Google Drive Folder) */}
      {activeTab === 'documents' && (
        <DocumentsDraftsView
          caseData={caseData}
          userRole={userRole}
          onPreviewDoc={setPreviewDoc}
        />
      )}

      {/* Document View / Preview Modal */}
      <DocumentPreviewModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        document={previewDoc}
        onApprove={reviewSubmissionTask ? async () => {
          if (previewDoc?.id) {
            try {
              let res: any;
              try {
                res = await api.patch(`/documents/${previewDoc.id}`, { status: 'Approved' });
              } catch {
                res = await api.put(`/documents/${previewDoc.id}`, { status: 'Approved' });
              }
              if (!res || !res.success) {
                throw new Error(res?.error || 'Server rejected document approval');
              }
              const updatedDoc = res.data || { ...previewDoc, status: 'Approved' };
              setLocalFreshDocs(prev => prev.map(d => d.id === previewDoc.id ? updatedDoc : d));
              if (onUpdateDocStatus) {
                await onUpdateDocStatus(previewDoc.id, 'Approved');
              }
              window.dispatchEvent(new CustomEvent('document_uploaded', { detail: { document: updatedDoc } }));
            } catch (err: any) {
              console.error('Failed to persist document approval:', err);
              alert(`Failed to approve document on server: ${err?.message || 'Server error'}`);
              return;
            }
          }
          await handleUpdateTaskStatus(reviewSubmissionTask.stageId, reviewSubmissionTask.task.id, 'Approved/Completed');
          setPreviewDoc(null);
          setReviewSubmissionTask(null);
        } : undefined}
        onRequestRevision={reviewSubmissionTask ? async () => {
          if (previewDoc?.id) {
            try {
              let res: any;
              try {
                res = await api.patch(`/documents/${previewDoc.id}`, { status: 'Needs Revision' });
              } catch {
                res = await api.put(`/documents/${previewDoc.id}`, { status: 'Needs Revision' });
              }
              if (!res || !res.success) {
                throw new Error(res?.error || 'Server rejected document revision request');
              }
              const updatedDoc = res.data || { ...previewDoc, status: 'Needs Revision' };
              setLocalFreshDocs(prev => prev.map(d => d.id === previewDoc.id ? updatedDoc : d));
              if (onUpdateDocStatus) {
                await onUpdateDocStatus(previewDoc.id, 'Needs Revision');
              }
              window.dispatchEvent(new CustomEvent('document_uploaded', { detail: { document: updatedDoc } }));
            } catch (err: any) {
              console.error('Failed to persist document revision:', err);
              alert(`Failed to request revision for document on server: ${err?.message || 'Server error'}`);
              return;
            }
          }
          await handleUpdateTaskStatus(reviewSubmissionTask.stageId, reviewSubmissionTask.task.id, 'Revision Required');
          setPreviewDoc(null);
          setReviewSubmissionTask(null);
        } : undefined}
      />

      {/* Client Submission Review Modal (Hidden while previewing document so it does not block the PDF) */}
      {reviewSubmissionTask && !previewDoc && (() => {
        const sub = getTaskClientSubmission(reviewSubmissionTask.task);
        const taskName = reviewSubmissionTask.task.name;
        const stageId = reviewSubmissionTask.stageId;
        const taskId = reviewSubmissionTask.task.id;

        return (
          <Modal
            isOpen={true}
            onClose={() => setReviewSubmissionTask(null)}
            title={`Review Client Submission: ${taskName}`}
            subtitle="USCIS EB-2 NIW Evidentiary Assessment & Attorney Sign-off"
            maxWidth="max-w-2xl"
          >
            <div className="space-y-4 text-xs">
              {/* Submission Header Banner */}
              <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-purple-950 block text-xs">
                      Submitted by Client ({caseData.clientName || 'Petitioner'})
                    </span>
                    <span className="text-[11px] text-purple-700">
                      Status: Under Review • Awaiting Attorney Review & Approval
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded text-[10px] font-bold bg-purple-200 text-purple-900 border border-purple-300 shrink-0">
                  Stage {stageId} Task
                </span>
              </div>

              {/* Case Specific Content */}
              {/* 1. Recommenders Roster (st2-2) */}
              {taskId === 'st2-2' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-purple-600" />
                      Nominated Independent Expert Recommenders ({sub.recommenders?.length || 0})
                    </h4>
                    <span className="text-[11px] text-slate-500 font-medium">
                      USCIS Target: 3 to 5 Independent Testimonial Letters
                    </span>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {(sub.recommenders || []).map((rec: any, idx: number) => (
                      <div key={idx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between gap-3 hover:bg-slate-100/60 transition-colors">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs">{rec.name}</span>
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                              {rec.relationship || 'Independent Expert'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 font-medium">
                            {rec.institution || rec.organization || 'Institutional Affiliation'}
                          </p>
                          {rec.field && (
                            <p className="text-[10px] text-slate-400">
                              Specialization: <span className="text-slate-600 font-semibold">{rec.field}</span>
                            </p>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0 flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" />
                          Nominated
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-blue-900 text-[11px] leading-relaxed">
                    <strong>Adjudication Standard:</strong> USCIS adjudicators place maximum weight on independent experts. Approving this submission confirms the recommender roster so legal drafting can initiate testimonial letters in Stage 3.
                  </div>
                </div>
              )}

              {/* 2. Proposed Endeavor Formulation (st2-1) */}
              {taskId === 'st2-1' && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2 text-blue-950">
                    <span className="font-bold text-xs block">Approved Proposed Endeavor Statement:</span>
                    <p className="p-3 bg-white rounded-lg border border-blue-200 text-slate-800 leading-relaxed font-medium text-xs">
                      "{sub.endeavorStatement || caseData?.dhanasar?.prong1?.endeavorSummary || `Advancing research, software architectures, and engineering innovations in ${caseData?.fieldCategory || 'technology'} to optimize critical systems, drive economic competitiveness, and advance national technological leadership in the United States.`}"
                    </p>
                  </div>

                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                    <span className="font-bold text-slate-800 text-xs block">Client Feedback &amp; Notes:</span>
                    <p className="p-2.5 bg-white rounded-lg border border-slate-200 text-slate-700 text-xs italic">
                      "{sub.feedback || 'Approved by client without changes.'}"
                    </p>
                  </div>
                </div>
              )}

              {/* 3. Physical Filing Address (st5-5) */}
              {taskId === 'st5-5' && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                    <span className="font-bold text-slate-800 text-xs block">Confirmed Physical Shipping Address:</span>
                    <div className="p-3 bg-white rounded-lg border border-slate-200 text-slate-800 text-xs space-y-1">
                      <p className="font-bold">{sub.shippingAddress?.street || '123 Innovation Boulevard, Suite 400'}</p>
                      <p>{sub.shippingAddress?.city || 'Cambridge'}, {sub.shippingAddress?.state || 'MA'} {sub.shippingAddress?.zip || '02142'}</p>
                      <p className="text-slate-500 text-[11px] pt-1 border-t border-slate-100">
                        Phone: <span className="font-semibold text-slate-700">{sub.shippingAddress?.phone || '+1 (555) 012-3456'}</span>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Document Evidence Uploads */}
              {((sub.documents && sub.documents.length > 0) || sub.type === 'document' || sub.docName) && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-blue-600" />
                      Submitted Evidence Document{sub.documents?.length > 1 ? 's' : ''} ({sub.documents?.length || 1}):
                    </span>
                    <span className="text-[10px] text-purple-800 font-bold bg-purple-100 px-2.5 py-0.5 rounded-full border border-purple-200">
                      Client Vault Attachment
                    </span>
                  </div>

                  <div className="space-y-2">
                    {(sub.documents && sub.documents.length > 0 ? sub.documents : [{
                      id: `doc-${taskId}`,
                      name: sub.docName || 'Submitted_Document.pdf',
                      category: 'Letters of Recommendation',
                      fileSize: '32 KB',
                      status: 'Pending Review'
                    }]).map((doc: any, idx: number) => (
                      <div 
                        key={doc.id || idx} 
                        className="p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl flex items-center justify-between gap-3 transition-colors shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-red-100 border border-red-200 text-red-600 flex items-center justify-center shrink-0 font-black text-[11px] shadow-2xs">
                            PDF
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 text-xs block truncate max-w-sm sm:max-w-md" title={doc.name}>
                              {doc.name}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 mt-0.5">
                              <span className="font-medium text-slate-600">{doc.category || 'Evidence Letter'}</span>
                              <span>•</span>
                              <span className="font-mono text-slate-400">{doc.fileSize || '32 KB'}</span>
                              <span>•</span>
                              <span className="px-1.5 py-0.2 rounded font-bold bg-blue-100 text-blue-800 text-[9px] border border-blue-200">
                                {doc.status || 'Pending Review'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                            title="Preview PDF Document"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDocumentFile(doc)}
                            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-100 rounded-lg cursor-pointer transition-colors border border-slate-200 bg-white shadow-2xs"
                            title="Download Document"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDocument(doc, reviewSubmissionTask?.task?.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-100 rounded-lg cursor-pointer transition-colors border border-slate-200 bg-white shadow-2xs"
                            title="Remove / Delete wrong document"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Client Action Note */}
              {sub.note && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="font-bold text-slate-800 text-xs block">Client Action Note:</span>
                  <p className="text-slate-700 text-xs leading-relaxed">
                    {sub.note}
                  </p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReviewSubmissionTask(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  Close
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const docsToUpdate = Array.isArray(sub.documents) ? sub.documents.filter((d: any) => Boolean(d?.id)) : [];
                      if (docsToUpdate.length > 0) {
                        try {
                          for (const d of docsToUpdate) {
                            let res: any;
                            try {
                              res = await api.patch(`/documents/${d.id}`, { status: 'Needs Revision' });
                            } catch {
                              res = await api.put(`/documents/${d.id}`, { status: 'Needs Revision' });
                            }
                            if (!res || !res.success) {
                              throw new Error(res?.error || `Failed to update document "${d.name || d.id}"`);
                            }
                            if (onUpdateDocStatus) {
                              await onUpdateDocStatus(d.id, 'Needs Revision');
                            }
                          }
                          setLocalFreshDocs(prev => prev.map(d => {
                            const match = docsToUpdate.find((u: any) => u.id === d.id);
                            return match ? { ...d, status: 'Needs Revision' } : d;
                          }));
                          window.dispatchEvent(new CustomEvent('document_uploaded'));
                        } catch (err: any) {
                          console.error('Failed to persist document revision status:', err);
                          alert(`Failed to save revision status to server: ${err?.message || 'Server error'}`);
                          return;
                        }
                      }
                      await handleUpdateTaskStatus(stageId, taskId, 'Revision Required');
                      setReviewSubmissionTask(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Request Revision</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const docsToUpdate = Array.isArray(sub.documents) ? sub.documents.filter((d: any) => Boolean(d?.id)) : [];
                      if (docsToUpdate.length > 0) {
                        try {
                          for (const d of docsToUpdate) {
                            let res: any;
                            try {
                              res = await api.patch(`/documents/${d.id}`, { status: 'Approved' });
                            } catch {
                              res = await api.put(`/documents/${d.id}`, { status: 'Approved' });
                            }
                            if (!res || !res.success) {
                              throw new Error(res?.error || `Failed to update document "${d.name || d.id}"`);
                            }
                            if (onUpdateDocStatus) {
                              await onUpdateDocStatus(d.id, 'Approved');
                            }
                          }
                          setLocalFreshDocs(prev => prev.map(d => {
                            const match = docsToUpdate.find((u: any) => u.id === d.id);
                            return match ? { ...d, status: 'Approved' } : d;
                          }));
                          window.dispatchEvent(new CustomEvent('document_uploaded'));
                        } catch (err: any) {
                          console.error('Failed to persist document approval:', err);
                          alert(`Failed to save document approval to server: ${err?.message || 'Server error'}`);
                          return;
                        }
                      }
                      await handleUpdateTaskStatus(stageId, taskId, 'Approved/Completed');
                      setReviewSubmissionTask(null);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve Submission</span>
                  </button>
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
};

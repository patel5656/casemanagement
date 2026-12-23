import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { UserRole, CaseItem, Client, CaseDocument, CaseTask, PaymentMilestone, CaseMessage, AppointmentItem, CaseTemplate, StageId, Recommender, AuditLogEntry } from './types';
import { api } from './services/api';

import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { DashboardView } from './components/dashboard/DashboardView';
import { CasesListView } from './components/cases/CasesListView';
import { CaseDetailView } from './components/cases/CaseDetailView';
import { ClientsView } from './components/clients/ClientsView';
import { AdminManagementView } from './components/admin/AdminManagementView';
import { TasksView } from './components/tasks/TasksView';
import { DocumentsView } from './components/documents/DocumentsView';
import { ReviewsView } from './components/reviews/ReviewsView';
import { CommunicationView } from './components/communication/CommunicationView';
import { PaymentsView } from './components/payments/PaymentsView';
import { TemplatesView } from './components/templates/TemplatesView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { ClientPortalView } from './components/clientPortal/ClientPortalView';
import { AppointmentsView } from './components/appointments/AppointmentsView';

import { AIAssistantModal } from './components/ai/AIAssistantModal';
import { NewCaseModal } from './components/modals/NewCaseModal';
import { NewDocModal } from './components/modals/NewDocModal';
import { NewRecommenderModal } from './components/modals/NewRecommenderModal';
import { AppointmentBookingModal } from './components/modals/AppointmentBookingModal';
import { ElectronicSignatureModal } from './components/modals/ElectronicSignatureModal';
import { USCISFormQuestionnaireModal } from './components/modals/USCISFormQuestionnaireModal';
import { ResumeBuildingModal } from './components/modals/ResumeBuildingModal';
import { LoginPage } from './components/auth/LoginPage';
import { WhatsAppModal } from './components/communication/WhatsAppModal';

// Tab to URL Route Path Mapping
const TAB_TO_PATH: Record<NavTab, string> = {
  dashboard: '/dashboard',
  cases: '/cases',
  clients: '/clients',
  adminManagement: '/admin-management',
  tasks: '/tasks',
  documents: '/documents',
  reviews: '/reviews',
  communication: '/communication',
  payments: '/payments',
  templates: '/templates',
  reports: '/reports',
  settings: '/settings',
  clientPortal: '/client-portal',
  forms: '/forms',
  appointments: '/appointments',
  postFiling: '/post-filing',
};

const PATH_TO_TAB: Record<string, NavTab> = {
  '/dashboard': 'dashboard',
  '/cases': 'cases',
  '/clients': 'clients',
  '/admin-management': 'adminManagement',
  '/tasks': 'tasks',
  '/documents': 'documents',
  '/reviews': 'reviews',
  '/communication': 'communication',
  '/payments': 'payments',
  '/templates': 'templates',
  '/reports': 'reports',
  '/settings': 'settings',
  '/client-portal': 'clientPortal',
  '/forms': 'forms',
  '/appointments': 'appointments',
  '/post-filing': 'postFiling',
};

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  // Require live backend verification before treating any stored token as authenticated
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    return Boolean(localStorage.getItem('jwt_token'));
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userRole, setUserRole] = useState<UserRole>('admin');
  const [currentUserEmail, setCurrentUserEmail] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string; email: string; role: UserRole; avatar?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const p = window.location.pathname;
    if (p.startsWith('/cases/')) return 'cases';
    return PATH_TO_TAB[p] || 'dashboard';
  });
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(() => {
    const p = window.location.pathname;
    if (p.startsWith('/cases/')) return p.replace('/cases/', '');
    return null;
  });

  // Modals State
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);
  const [isSignModalOpen, setIsSignModalOpen] = useState(false);
  const [isQuestionnaireModalOpen, setIsQuestionnaireModalOpen] = useState(false);

  // System Administrative Access & Activity History Log State
  const [activityLogs, setActivityLogs] = useState<AuditLogEntry[]>([
    {
      id: 'log-1',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      userEmail: 'admin@babelglobal.com',
      action: 'Super Admin Initialization',
      targetRole: 'admin',
      details: 'Super Administrator session initialized with unrestricted system access permissions.'
    }
  ]);

  // Core App State (default empty, loaded from backend)
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [documents, setDocuments] = useState<CaseDocument[]>([]);
  const [tasks, setTasks] = useState<CaseTask[]>([]);
  const [payments, setPayments] = useState<PaymentMilestone[]>([]);
  const [messages, setMessages] = useState<CaseMessage[]>(() => {
    try {
      const cached = localStorage.getItem('babel_app_messages_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem('babel_app_messages_cache', JSON.stringify(messages));
      } catch {}
    }
  }, [messages]);

  const handleMergeMessages = (incoming: CaseMessage[]) => {
    setMessages(prev => {
      const map = new Map<string, CaseMessage>();
      prev.forEach(m => map.set(m.id, m));
      incoming.forEach(m => map.set(m.id, m));
      return Array.from(map.values()).sort((a, b) => 
        (a.timestamp || '').localeCompare(b.timestamp || '')
      );
    });
  };
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [templates, setTemplates] = useState<CaseTemplate[]>([]);
  const [systemSettings, setSystemSettings] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isNewCaseModalOpen, setIsNewCaseModalOpen] = useState(false);
  const [isNewDocModalOpen, setIsNewDocModalOpen] = useState(false);
  const [isNewRecModalOpen, setIsNewRecModalOpen] = useState(false);
  const [isResumeBuildingModalOpen, setIsResumeBuildingModalOpen] = useState(false);
  const [resumeBuildingCase, setResumeBuildingCase] = useState<CaseItem | null>(null);
  const [commViewMode, setCommViewMode] = useState<'hub' | 'whatsapp'>('whatsapp');

  const handleOpenResumeBuilding = (c: CaseItem) => {
    setResumeBuildingCase(c);
    setIsResumeBuildingModalOpen(true);
  };

  // Mobile navigation drawer state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // Centralized case data properties mapper
  const mapCaseData = (c: any) => {
    let stage = Number(c.currentStage) || 1;
    if (stage > 7) {
      if (stage >= 9 && stage <= 12) stage = 4;
      else if (stage >= 13) stage = 5;
      else stage = 1;
    }

    // Extract workflowTasks and plain-text staffNotes safely from JSON notes if present
    let workflowTasks: any[] | null = null;
    let staffNotes = '';
    if (c.workflowTasks && Array.isArray(c.workflowTasks)) {
      workflowTasks = c.workflowTasks;
    }
    if (typeof c.notes === 'string' && c.notes.trim()) {
      try {
        const parsedNotes = JSON.parse(c.notes);
        if (parsedNotes && typeof parsedNotes === 'object') {
          if (!workflowTasks && Array.isArray(parsedNotes.workflowTasks)) {
            workflowTasks = parsedNotes.workflowTasks;
          }
          if (typeof parsedNotes.staffNotes === 'string') {
            staffNotes = parsedNotes.staffNotes;
          } else if (typeof parsedNotes.rawNotes === 'string') {
            staffNotes = parsedNotes.rawNotes;
          }
        } else {
          staffNotes = c.notes;
        }
      } catch {
        staffNotes = c.notes;
      }
    }

    // Use authoritative backend values (no stale localStorage overrides for business fields)
    const assignedWriter = c.assignedWriter && c.assignedWriter !== '—' ? c.assignedWriter : '';
    const assignedReviewer = c.assignedReviewer && c.assignedReviewer !== '—' ? c.assignedReviewer : '';
    const targetFilingDate = c.targetFilingDate || '';

    let status = c.status;
    if (status === 'Draft') {
      status = 'In Progress';
    }
    if (!status) {
      status = stage === 6 ? 'Completed' : stage === 7 ? 'Delivered' : 'In Progress';
    }

    return {
      ...c,
      currentStage: stage,
      assignedWriter,
      assignedReviewer,
      targetFilingDate,
      status,
      priority: c.priority || 'Medium',
      title: c.title || '',
      workflowTasks: workflowTasks || null,
      staffNotes,
      clientName: c.client?.name || c.clientName || 'Unknown',
      clientEmail: c.client?.email || c.clientEmail || '',
      clientPhone: c.client?.phone || c.clientPhone || '',
      dhanasar: c.dhanasarProngs || undefined,
      recommenders: c.recommenders || [],
      documentsCount: c.documents?.length || 0,
      notes: c.notes || '',
      lastUpdated: c.lastUpdated ? String(c.lastUpdated).substring(0, 16).replace('T', ' ') : ''
    };
  };

  // 1. Session verification & cleanup of obsolete shared workflow keys
  useEffect(() => {
    // Purge any legacy cross-case workflow keys to prevent cross-contamination
    [
      'workflow_stage_tasks_master',
      'workflow_stage_tasks_shared',
      'workflow_stage_tasks_latest',
      'completed_client_tasks_shared',
      'completed_client_tasks_default',
      'workflow_stage_tasks_8fd91a8a-eb16-4a08-8a54-f8275760c44f',
      'workflow_stage_tasks_NIW-2026-002',
      'completed_client_tasks_8fd91a8a-eb16-4a08-8a54-f8275760c44f',
      'completed_client_tasks_NIW-2026-002'
    ].forEach(k => {
      try { localStorage.removeItem(k); } catch {}
    });

    const token = localStorage.getItem('jwt_token');

    // If no token exists, send to login
    if (!token) {
      localStorage.removeItem('currentUser');
      localStorage.removeItem('override_user_role');
      setIsAuthenticated(false);
      setIsAuthChecking(false);
      setCurrentUser(null);
      setCurrentUserEmail('');
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
      return;
    }

    const clearSessionAndRedirect = () => {
      localStorage.removeItem('jwt_token');
      localStorage.removeItem('currentUser');
      localStorage.removeItem('override_user_role');
      setIsAuthenticated(false);
      setCurrentUser(null);
      setCurrentUserEmail('');
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
    };

    const fetchCurrentUser = async () => {
      try {
        const res = await api.get('/auth/me');
        if (res.success && res.user) {
          setIsAuthenticated(true);
          setUserRole(res.user.role as UserRole);
          setCurrentUserEmail(res.user.email);
          setCurrentUser(res.user);
        } else {
          clearSessionAndRedirect();
        }
      } catch (e: any) {
        console.warn('[AUTH] Backend session verification failed, clearing stored credentials:', e?.message || e);
        clearSessionAndRedirect();
      } finally {
        setIsAuthChecking(false);
      }
    };
    fetchCurrentUser();
  }, []);

  // Clear legacy stale document status overrides from localStorage so database is authoritative
  useEffect(() => {
    try {
      localStorage.removeItem('document_status_overrides');
    } catch {}
  }, []);

  const handleUpdateDocStatus = async (docId: string, newStatus: any): Promise<boolean> => {
    try {
      let res: any;
      try {
        res = await api.patch(`/documents/${docId}`, { status: newStatus });
      } catch (patchErr) {
        res = await api.put(`/documents/${docId}`, { status: newStatus });
      }

      if (res && res.success && res.data) {
        const confirmedDoc: CaseDocument = res.data;
        setDocuments(prev => prev.map(d => d.id === docId ? { ...d, status: confirmedDoc.status || newStatus } : d));
        window.dispatchEvent(new CustomEvent('document_uploaded', { detail: { document: confirmedDoc } }));
        return true;
      } else {
        throw new Error(res?.error || 'Document status update was not confirmed by the server');
      }
    } catch (err: any) {
      console.error('Failed to persist document status:', err);
      alert(`Failed to save document status to database: ${err?.message || 'Server error'}`);
      return false;
    }
  };

  // Real-time synchronization of newly uploaded documents & task events across components & roles
  useEffect(() => {
    const handleDocumentUploaded = (e: any) => {
      const newDoc = e?.detail?.document;
      if (newDoc) {
        setDocuments(prev => {
          const map = new Map<string, CaseDocument>();
          map.set(newDoc.id, newDoc);
          prev.forEach(d => map.set(d.id, d));
          return Array.from(map.values());
        });
      }
      // Authoritative background refresh from server
      api.get('/documents').then(res => {
        if (res.success && Array.isArray(res.data)) {
          setDocuments(res.data);
        }
      }).catch(() => {});
    };

    const handleDocumentDeleted = (e: any) => {
      const docId = e?.detail?.documentId;
      const docName = e?.detail?.docName;
      if (docId || docName) {
        setDocuments(prev => prev.filter(d => d.id !== docId && d.name !== docName));
      }
    };

    window.addEventListener('document_uploaded', handleDocumentUploaded);
    window.addEventListener('workflow_task_updated', handleDocumentUploaded);
    window.addEventListener('document_deleted', handleDocumentDeleted);

    return () => {
      window.removeEventListener('document_uploaded', handleDocumentUploaded);
      window.removeEventListener('workflow_task_updated', handleDocumentUploaded);
      window.removeEventListener('document_deleted', handleDocumentDeleted);
    };
  }, []);

  // 2. Fetch data dynamically based on the active tab
  useEffect(() => {
    if (!isAuthenticated) return;

    const loadDataForTab = async () => {
      try {
        // Guarantee client's active petition profile & case are loaded for any client workspace tab
        if (userRole === 'client') {
          try {
            const myCaseRes = await api.get('/cases/my-case');
            if (myCaseRes.success && myCaseRes.data) {
              const mapped = mapCaseData(myCaseRes.data);
              setCases(prev => {
                const exists = prev.find(c => c.id === mapped.id);
                return exists ? prev.map(c => (c.id === mapped.id ? mapped : c)) : [mapped, ...prev];
              });
            }
          } catch (err) {
            console.error('Error fetching client active case in loadDataForTab:', err);
          }
        }

        switch (activeTab) {
          case 'dashboard': {
            const [dashboardCases, dashDocs, dashboardTasks] = await Promise.all([
              api.get('/cases'),
              api.get('/documents'),
              api.get('/tasks')
            ]);
            if (dashboardCases.success && Array.isArray(dashboardCases.data)) {
              setCases(dashboardCases.data.map(mapCaseData));
            }
            if (dashDocs.success && Array.isArray(dashDocs.data)) {
              setDocuments(dashDocs.data);
            }
            if (dashboardTasks.success && Array.isArray(dashboardTasks.data)) {
              setTasks(dashboardTasks.data);
            }
            break;
          }

          case 'cases':
          case 'reviews': {
            const [casesRes, casesDocs] = await Promise.all([
              api.get('/cases'),
              api.get('/documents')
            ]);
            if (casesRes.success && Array.isArray(casesRes.data)) {
              setCases(casesRes.data.map(mapCaseData));
            }
            if (casesDocs.success && Array.isArray(casesDocs.data)) {
              setDocuments(casesDocs.data);
            }
            break;
          }

          case 'clients': {
            const clientsRes = await api.get('/clients');
            if (clientsRes.success && Array.isArray(clientsRes.data)) {
              setClients(clientsRes.data);
            }
            break;
          }

          case 'tasks':
            const tasksRes = await api.get('/tasks');
            if (tasksRes.success) {
              setTasks(tasksRes.data);
            }
            if (userRole === 'client') {
              const myCaseRes = await api.get('/cases/my-case');
              if (myCaseRes.success && myCaseRes.data) {
                const mapped = mapCaseData(myCaseRes.data);
                setCases(prev => {
                  const exists = prev.find(c => c.id === mapped.id);
                  return exists
                    ? prev.map(c => (c.id === mapped.id ? mapped : c))
                    : [mapped, ...prev];
                });
              }
              const myDocsRes = await api.get('/documents');
              if (myDocsRes.success) setDocuments(myDocsRes.data);
            }
            break;

          case 'documents':
            const docsRes = await api.get('/documents');
            if (docsRes.success) {
              setDocuments(docsRes.data);
            }
            break;

          case 'communication':
            if (userRole === 'client') {
              const myCaseRes = await api.get('/cases/my-case');
              if (myCaseRes.success && myCaseRes.data) {
                const mapped = mapCaseData(myCaseRes.data);
                setCases(prev => {
                  const exists = prev.find(c => c.id === mapped.id);
                  return exists ? prev.map(c => (c.id === mapped.id ? mapped : c)) : [mapped, ...prev];
                });
              }
            }
            // Chat needs cases (for selection) and message threads
            const commCases = await api.get('/cases');
            if (commCases.success && Array.isArray(commCases.data)) {
              const mappedCases = commCases.data.map(mapCaseData);
              setCases(prev => {
                if (userRole === 'client') {
                  const clientMatches = mappedCases.filter((c: any) => 
                    c.clientId === currentUser?.id || 
                    c.clientEmail === currentUser?.email || 
                    c.clientName === currentUser?.name
                  );
                  clientMatches.sort((a: any, b: any) => (b.documentsCount || 0) - (a.documentsCount || 0));
                  const otherCases = mappedCases.filter((c: any) => !clientMatches.some((m: any) => m.id === c.id));
                  return [...clientMatches, ...otherCases];
                }
                return mappedCases;
              });
            }
            const messagesRes = await api.get('/messages');
            if (messagesRes.success && Array.isArray(messagesRes.data)) {
              handleMergeMessages(messagesRes.data);
            }
            break;

          case 'payments':
            // Payments needs cases (for syncing invoice) and milestones
            const payCases = await api.get('/cases');
            if (payCases.success) {
              setCases(payCases.data.map(mapCaseData));
            }
            const paymentsRes = await api.get('/payments');
            if (paymentsRes.success) {
              setPayments(paymentsRes.data);
            }
            break;

          case 'appointments':
            const appointmentsRes = await api.get('/appointments');
            if (appointmentsRes.success) {
              setAppointments(appointmentsRes.data);
            }
            break;

          case 'templates':
            const templatesRes = await api.get('/templates');
            if (templatesRes.success) {
              setTemplates(templatesRes.data);
            }
            const templatesCases = await api.get('/cases');
            if (templatesCases.success) {
              setCases(templatesCases.data.map(mapCaseData));
            }
            break;

          case 'settings':
            const settingsRes = await api.get('/settings');
            if (settingsRes.success) {
              setSystemSettings(settingsRes.data.settings);
              setActivityLogs(settingsRes.data.auditLogs);
            }
            break;

          // Client workspace tabs — fetch the client's own case via /cases/my-case
          case 'clientPortal':
          case 'postFiling':
          case 'forms':
            const myCaseRes = await api.get('/cases/my-case');
            if (myCaseRes.success && myCaseRes.data) {
              const mapped = mapCaseData(myCaseRes.data);
              setCases(prev => {
                // Replace existing entry if present, otherwise prepend
                const exists = prev.find(c => c.id === mapped.id);
                return exists
                  ? prev.map(c => (c.id === mapped.id ? mapped : c))
                  : [mapped, ...prev];
              });
              // Also load documents and messages for client portal tabs
              const myDocsRes = await api.get('/documents');
              if (myDocsRes.success) setDocuments(myDocsRes.data);
              const myMsgsRes = await api.get('/messages');
              if (myMsgsRes.success && Array.isArray(myMsgsRes.data)) {
                handleMergeMessages(myMsgsRes.data);
              }
            }
            break;

          default:
            break;

        }
      } catch (error) {
        console.error(`Error loading data for tab ${activeTab}:`, error);
      }
    };

    loadDataForTab();
  }, [isAuthenticated, activeTab]);

  const ROLE_ALLOWED_TABS: Record<UserRole, NavTab[]> = {
    superadmin: ['dashboard', 'clients', 'adminManagement', 'cases', 'tasks', 'documents', 'reviews', 'communication', 'payments', 'templates', 'reports', 'settings'],
    admin: ['dashboard', 'cases', 'clients', 'adminManagement', 'tasks', 'documents', 'reviews', 'communication', 'appointments', 'payments', 'templates', 'reports', 'settings'],
    writer: ['dashboard', 'cases', 'tasks', 'documents', 'communication', 'templates'],
    reviewer: ['dashboard', 'cases', 'tasks', 'documents', 'reviews', 'communication', 'templates', 'reports'],
    client: ['clientPortal', 'tasks', 'documents', 'forms', 'payments', 'communication', 'appointments', 'postFiling', 'settings'],
  };

  // Sync URL Path with Active Tab state & Route Access Control
  useEffect(() => {
    const path = location.pathname;

    // Strict unauthenticated route protection: redirect to /login
    if (!isAuthenticated) {
      if (path !== '/login') {
        navigate('/login', { replace: true });
      }
      return;
    }

    if (path === '/login' || path === '/' || path === '') {
      const defaultTab = userRole === 'client' ? 'clientPortal' : 'dashboard';
      navigate(TAB_TO_PATH[activeTab] || TAB_TO_PATH[defaultTab] || '/dashboard', { replace: true });
      return;
    }

    if (path.startsWith('/cases/')) {
      const allowed = ROLE_ALLOWED_TABS[userRole] || [];
      if (!allowed.includes('cases')) {
        const defaultTab = userRole === 'client' ? 'clientPortal' : 'dashboard';
        navigate(TAB_TO_PATH[defaultTab], { replace: true });
        return;
      }
      const caseIdFromUrl = path.replace('/cases/', '');
      if (userRole === 'writer' && cases.length > 0) {
        const myName = (currentUser?.name || '').toLowerCase();
        const isAssigned = cases.some(c => {
          if (c.id !== caseIdFromUrl && c.caseNumber !== caseIdFromUrl) return false;
          const assigned = (c.assignedWriter || '').toLowerCase();
          return !assigned || assigned === 'unassigned' || (myName && assigned.includes(myName));
        });
        if (!isAssigned) {
          navigate('/cases', { replace: true });
          return;
        }
      }
      setActiveTab('cases');
      setSelectedCaseId(caseIdFromUrl);
      return;
    }

    const matchedTab = PATH_TO_TAB[path];
    if (matchedTab) {
      const allowed = ROLE_ALLOWED_TABS[userRole] || [];
      if (!allowed.includes(matchedTab)) {
        const defaultTab = userRole === 'client' ? 'clientPortal' : 'dashboard';
        navigate(TAB_TO_PATH[defaultTab], { replace: true });
        return;
      }
      setActiveTab(matchedTab);
      setSelectedCaseId(null);
    }
  }, [location.pathname, userRole, isAuthenticated]);

  const handleSaveSettings = async (updatedSettings: any) => {
    try {
      const res = await api.put('/settings', updatedSettings);
      if (res.success) {
        setSystemSettings(res.data);
        const settingsRes = await api.get('/settings');
        if (settingsRes.success) {
          setSystemSettings(settingsRes.data.settings);
          setActivityLogs(settingsRes.data.auditLogs);
        }
      }
    } catch (error) {
      console.error('Error saving system settings:', error);
    }
  };

  // Navigate to Tab & Update URL (supports optional filter parameters)
  const navigateToTab = (tab: NavTab, options?: { stageIds?: number[]; category?: string }) => {
    setActiveTab(tab);
    setSelectedCaseId(null);
    setIsMobileMenuOpen(false);
    let targetPath = TAB_TO_PATH[tab] || '/dashboard';
    if (tab === 'cases' && options) {
      const params = new URLSearchParams();
      if (options.stageIds && options.stageIds.length > 0) {
        params.set('stageIds', options.stageIds.join(','));
      }
      if (options.category) {
        params.set('category', options.category);
      }
      const qs = params.toString();
      if (qs) {
        targetPath = `${targetPath}?${qs}`;
      }
    }
    navigate(targetPath);
  };

  // Helper to change role & switch to appropriate role workspace view + log "View As" activity
  const handleRoleChange = (role: UserRole) => {
    const newLog: AuditLogEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      userEmail: currentUserEmail,
      action: 'View As / Role Switch',
      targetRole: role,
      details: `Super Admin accessed role workspace: ${role.toUpperCase()}`
    };
    setActivityLogs(prev => [newLog, ...prev]);

    setUserRole(role);
    setSelectedCaseId(null);
    let defaultTab: NavTab = 'dashboard';
    if (role === 'client') {
      defaultTab = 'clientPortal';
    } else if (role === 'writer') {
      defaultTab = 'cases';
    } else if (role === 'reviewer') {
      defaultTab = 'reviews';
    }
    navigateToTab(defaultTab);
  };

  // Auth Handlers with automatic workspace routing & activity logging
  const handleLogin = async (role: UserRole, email: string) => {
    setSelectedCaseId(null);

    try {
      const res = await api.get('/auth/me');
      if (!res.success || !res.user) {
        throw new Error('Backend session verification failed');
      }
      const verifiedRole = (res.user.role as UserRole) || role;
      const verifiedEmail = res.user.email || email;
      setCurrentUser(res.user);
      setUserRole(verifiedRole);
      setCurrentUserEmail(verifiedEmail);
      setIsAuthenticated(true);

      const loginLog: AuditLogEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        userEmail: verifiedEmail,
        action: verifiedRole === 'admin' ? 'Case Admin Authentication' : verifiedRole === 'superadmin' ? 'Super Admin Authentication' : 'Account Sign In',
        targetRole: verifiedRole,
        details: `Signed in to portal. Automatically routed to ${verifiedRole.toUpperCase()} assigned workspace.`
      };
      setActivityLogs(prev => [loginLog, ...prev]);

      let targetTab: NavTab = 'dashboard';
      if (verifiedRole === 'client') targetTab = 'clientPortal';
      else if (verifiedRole === 'writer') targetTab = 'cases';
      else if (verifiedRole === 'reviewer') targetTab = 'reviews';

      setActiveTab(targetTab);
      navigate(TAB_TO_PATH[targetTab]);
    } catch (err) {
      console.error('Error verifying user profile on login:', err);
      localStorage.removeItem('jwt_token');
      localStorage.removeItem('currentUser');
      localStorage.removeItem('override_user_role');
      setIsAuthenticated(false);
      setCurrentUser(null);
      setCurrentUserEmail('');
      navigate('/login', { replace: true });
    }
  };

  const handleLogout = () => {
    const cachePrefixes = [
      'babel_app_messages_cache',
      'babel_hub_admin_messages_cache',
      'local_case_documents_',
      'workflow_stage_tasks_',
      'case_writer_',
      'case_due_date_',
      'case_status_',
      'drive_folder_'
    ];
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('override_user_role');
    try {
      Object.keys(localStorage).forEach(key => {
        if (cachePrefixes.some(prefix => key.startsWith(prefix))) {
          localStorage.removeItem(key);
        }
      });
    } catch {}
    sessionStorage.clear();
    setIsAuthenticated(false);
    setCurrentUser(null);
    setCurrentUserEmail('');
    setUserRole('client');
    navigate('/login', { replace: true });
  };

  // Case Selection with URL sync
  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setActiveTab('cases');
    navigate(`/cases/${caseId}`);
  };

  const handleUpdateStage = async (caseId: string, newStage: StageId) => {
    const caseToUpdate = cases.find(c => c.id === caseId || c.caseNumber === caseId);
    if (!caseToUpdate) {
      throw new Error('Case not found in current workspace.');
    }

    const stageNum = Number(newStage) as StageId;
    const autoStatus = stageNum === 6 ? 'Completed' : stageNum === 7 ? 'Delivered' : 'In Progress';
    const data = await api.patch(`/cases/${caseToUpdate.caseNumber}/stage`, { stageId: stageNum });
    if (!data || !data.success) {
      throw new Error(data?.error || 'Failed to update case stage.');
    }

    setCases(prev => prev.map(c => {
      if (c.id === caseId || c.caseNumber === caseId) {
        return {
          ...c,
          currentStage: stageNum,
          status: data.data?.status || autoStatus,
          lastUpdated: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return c;
    }));
  };

  const handleUpdateCase = (caseId: string, updates: Partial<CaseItem>) => {
    setCases(prev => prev.map(c => {
      if (c.id === caseId || c.caseNumber === caseId) {
        return {
          ...c,
          ...updates,
          lastUpdated: new Date().toISOString().replace('T', ' ').substring(0, 16)
        };
      }
      return c;
    }));
  };

  useEffect(() => {
    const handleCaseUpdated = (event: any) => {
      const { caseId, caseNumber, assignedWriter, currentStage, targetFilingDate, status } = event.detail || {};
      const idToMatch = caseId || caseNumber;
      if (!idToMatch) return;
      setCases(prev => prev.map(c => {
        if (c.id === idToMatch || c.caseNumber === idToMatch) {
          return {
            ...c,
            ...(assignedWriter !== undefined ? { assignedWriter } : {}),
            ...(currentStage !== undefined ? { currentStage: Number(currentStage) as StageId } : {}),
            ...(targetFilingDate !== undefined ? { targetFilingDate } : {}),
            ...(status !== undefined ? { status } : {}),
            lastUpdated: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
        }
        return c;
      }));
    };

    window.addEventListener('case_updated', handleCaseUpdated);
    return () => window.removeEventListener('case_updated', handleCaseUpdated);
  }, []);

  const handleAddCase = async (newCase: CaseItem) => {
    // Append the client-side mapped object to state immediately for responsiveness
    setCases([newCase, ...cases]);
    
    // Then fetch updated lists from database to ensure full sync
    try {
      const [casesRes, clientsRes] = await Promise.all([
        api.get('/cases'),
        api.get('/clients')
      ]);
      
      if (casesRes.success) {
        setCases(casesRes.data.map(mapCaseData));
      }
      if (clientsRes.success) {
        setClients(clientsRes.data);
      }
    } catch (error) {
      console.error('Error syncing cases/clients after intake:', error);
    }
  };

  const handleClientUpdated = async () => {
    try {
      const clientsRes = await api.get('/clients');
      if (clientsRes.success) {
        setClients(clientsRes.data);
      }
      const casesRes = await api.get('/cases');
      if (casesRes.success && Array.isArray(casesRes.data)) {
        setCases(casesRes.data.map(mapCaseData));
      }
      const tasksRes = await api.get('/tasks');
      if (tasksRes.success) {
        setTasks(tasksRes.data);
      }
    } catch (error) {
      console.error('Error refreshing database records:', error);
    }
  };

  const handleAddDoc = async (newDocOrDocs: CaseDocument | CaseDocument[]) => {
    const docsArray = Array.isArray(newDocOrDocs) ? newDocOrDocs : [newDocOrDocs];
    setDocuments(prev => [...docsArray, ...prev]);
    // Also increment documentsCount on the specific cases
    setCases(prev => prev.map(c => {
      const addedForThisCase = docsArray.filter(d => d.caseId === c.id).length;
      if (addedForThisCase > 0) {
        return {
          ...c,
          documentsCount: (c.documentsCount || 0) + addedForThisCase
        };
      }
      return c;
    }));

    // Re-sync with backend to guarantee all views have the latest documents
    try {
      const [freshDocs, freshCases] = await Promise.all([
        api.get('/documents'),
        api.get('/cases')
      ]);
      if (freshDocs.success) setDocuments(freshDocs.data);
      if (freshCases.success) setCases(freshCases.data.map(mapCaseData));
    } catch (e) {
      console.error('Error syncing after document upload:', e);
    }

    // Auto-update pending document tasks to 'Under Review'
    const targetCaseId = docsArray[0]?.caseId || selectedCaseId || cases[0]?.id;
    const targetCase = cases.find(c => c.id === targetCaseId) || cases[0];
    if (targetCaseId) {
      const candidateKeys = [
        `workflow_stage_tasks_${targetCaseId}`,
        targetCase?.caseNumber ? `workflow_stage_tasks_${targetCase.caseNumber}` : null
      ].filter(Boolean) as string[];

      for (const adminKey of candidateKeys) {
        try {
          const saved = localStorage.getItem(adminKey);
          if (saved) {
            const stages = JSON.parse(saved);
            const updated = stages.map((st: any) => ({
              ...st,
              tasks: st.tasks.map((t: any) => {
                if ((t.id === 'st1-2' || t.id === 'st1-5' || t.id === 'st2-5' || t.id === 'st6-4') && (t.status === 'Awaiting Client' || t.status === 'Not Started' || t.status === 'Revision Required')) {
                  return { ...t, status: 'Under Review' };
                }
                return t;
              })
            }));
            localStorage.setItem(adminKey, JSON.stringify(updated));
          }
        } catch {}
      }

      window.dispatchEvent(new CustomEvent('workflow_task_updated', {
        detail: { caseId: targetCaseId, caseNumber: targetCase?.caseNumber, newStatus: 'Under Review' }
      }));
      try {
        const bc = new BroadcastChannel('jurisflow_workflow_sync');
        bc.postMessage({ caseId: targetCaseId, caseNumber: targetCase?.caseNumber, newStatus: 'Under Review' });
        bc.close();
      } catch {}
    }
  };

  const handleAddRecommender = (rec: Recommender) => {
    if (!selectedCaseId) return;
    setCases(cases.map(c => {
      if (c.id === selectedCaseId) {
        return { ...c, recommenders: [...c.recommenders, rec] };
      }
      return c;
    }));
  };

  const handleBookAppointment = async (apptData: any) => {
    try {
      const activeClientName = apptData.clientName || currentUser?.name || cases[0]?.clientName || 'Client';
      const activeClientEmail = apptData.clientEmail || currentUser?.email || cases[0]?.clientEmail || '';
      const payload = {
        clientName: activeClientName,
        clientEmail: activeClientEmail,
        type: apptData.type,
        specialist: apptData.specialist,
        date: apptData.date,
        time: apptData.time,
        duration: apptData.duration || '30 mins',
        status: 'Upcoming',
        meetingUrl: apptData.meetingUrl || `https://meet.babelglobal.com/call-${Math.floor(100 + Math.random() * 900)}`,
        notes: apptData.notes || ''
      };
      const data = await api.post('/appointments', payload);
      if (data.success) {
        setAppointments(prev => [...prev, data.data]);
        const updated = await api.get('/appointments');
        if (updated.success) setAppointments(updated.data);
      }
    } catch (err: any) {
      alert(`Booking failed: ${err.message}`);
    }
  };

  const handleDeleteCase = async (caseId: string) => {
    try {
      const res = await api.delete(`/cases/${caseId}`);
      if (res && res.success) {
        setCases(prev => prev.filter(c => c.id !== caseId));
        if (selectedCaseId === caseId) {
          setSelectedCaseId(null);
          navigate('/cases');
        }
      } else {
        alert(res?.error || 'Failed to delete case');
      }
    } catch (err: any) {
      console.error('Error deleting case:', err.message);
      alert(`Failed to delete case: ${err.message || 'Network error'}`);
    }
  };

  const handleArchiveCase = async (caseId: string) => {
    try {
      const res = await api.patch(`/cases/${caseId}`, { status: 'Archived' });
      if (res && res.success) {
        setCases(prev => prev.map(c => c.id === caseId ? { ...c, status: 'Archived' } : c));
        window.dispatchEvent(new CustomEvent('case_updated', {
          detail: { caseId, status: 'Archived' }
        }));
      } else {
        alert(res?.error || 'Failed to archive case');
      }
    } catch (err: any) {
      console.error('Error archiving case:', err);
      alert(`Failed to archive case: ${err.message || 'Network error'}`);
    }
  };

  // Current active case detail object
  const activeCase = cases.find(c => c.id === selectedCaseId);

  // Priority client case selector: match client id/email/name, and pick the case that has documents/activity
  const activeClientCase = React.useMemo(() => {
    if (userRole !== 'client') return null;
    const clientMatches = cases.filter(c => {
      const matchId = currentUser?.id && (c.clientId === currentUser.id || (c as any).client?.id === currentUser.id);
      const matchEmail = (currentUser?.email || currentUserEmail) && (
        c.clientEmail === currentUser?.email || 
        c.clientEmail === currentUserEmail ||
        (c as any).client?.email === currentUser?.email ||
        (c as any).client?.email === currentUserEmail
      );
      const matchName = currentUser?.name && (
        c.clientName === currentUser.name ||
        (c as any).client?.name === currentUser.name
      );
      return matchId || matchEmail || matchName;
    });

    if (clientMatches.length > 0) {
      return clientMatches.sort((a, b) => (b.documentsCount || 0) - (a.documentsCount || 0))[0];
    }
    if (cases.length > 0) return cases[0];

    // Resilient fallback: ensure client always has an active petition profile object
    if (currentUser || currentUserEmail) {
      return {
        id: currentUser?.id || 'client-case-active',
        caseNumber: 'NIW-2026-ACTIVE',
        clientId: currentUser?.id || 'client-active-id',
        clientName: currentUser?.name || 'Client (Petitioner)',
        clientEmail: currentUser?.email || currentUserEmail || 'client@babelglobal.com',
        petitionCategory: 'EB-2 NIW' as const,
        fieldCategory: 'Proposed Endeavor & Research',
        assignedWriter: 'Petition Drafter 1',
        assignedReviewer: 'Senior Reviewer',
        currentStage: 2 as StageId,
        priorityDate: new Date().toISOString().split('T')[0],
        status: 'In Progress' as any,
        documentsCount: documents?.length || 0,
        recommenders: [],
        riskLevel: 'low' as const,
        targetFilingDate: '2026-12-31',
        uscisServiceCenter: 'Nebraska (NSC)' as const,
        premiumProcessing: false,
        dhanasar: {
          prong1: { title: 'Substantial Merit & National Importance', endeavorSummary: '', usImpactAreas: [], nationalImportanceScore: 0 },
          prong2: { title: 'Well Positioned to Advance the Endeavor', educationTrack: '', keyAchievements: [], citationPercentile: '', fundingSecured: '' },
          prong3: { title: 'On Balance Beneficial to Waive Job Offer & PERM', urgencyArguments: [], uniqueExpertise: '' }
        },
        notes: 'Active client petition profile',
        lastUpdated: new Date().toISOString().replace('T', ' ').substring(0, 16)
      } as CaseItem;
    }
    return null;
  }, [cases, userRole, currentUser, currentUserEmail, documents?.length]);

  // Filter cases accessible to current user role using authoritative backend fields
  const roleFilteredCases = cases.filter(c => {
    if (userRole === 'client') {
      return c.clientEmail === currentUserEmail || c.clientId === currentUser?.id;
    }
    if (userRole === 'writer') {
      const assigned = (c.assignedWriter || '').toLowerCase().trim();
      const currentName = (currentUser?.name || '').toLowerCase().trim();
      return !assigned || assigned === 'unassigned' || (Boolean(currentName) && assigned.includes(currentName));
    }
    if (userRole === 'reviewer') {
      const assignedRev = (c.assignedReviewer || '').toLowerCase().trim();
      const currentName = (currentUser?.name || '').toLowerCase().trim();
      return !assignedRev || assignedRev === 'unassigned' || (Boolean(currentName) && assignedRev.includes(currentName)) || c.currentStage >= 4;
    }
    // Administrators & Super Administrators retain full oversight of all cases
    return true;
  });

  // Wait for backend session verification before rendering Login or Dashboard
  if (isAuthChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-200 text-sm font-medium">
        Verifying session...
      </div>
    );
  }

  // If user is not authenticated or at /login route, render Login Page
  if (!isAuthenticated || location.pathname === '/login') {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-screen bg-slate-100 font-sans text-slate-900 overflow-hidden">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        userRole={userRole}
        setUserRole={handleRoleChange}
        openAIAssistant={() => setIsAiModalOpen(true)}
        openWhatsAppModal={() => setCommViewMode('whatsapp')}
        openHubLogs={() => setCommViewMode('hub')}
        activeCaseCount={roleFilteredCases.length}
        onLogout={handleLogout}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        <Header
          userRole={userRole}
          currentUser={currentUser}
          activeTab={activeTab}
          onNavigateTab={navigateToTab}
          openNewCaseModal={() => setIsNewCaseModalOpen(true)}
          openNewDocModal={() => setIsNewDocModalOpen(true)}
          openAIAssistant={() => setIsAiModalOpen(true)}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          onLogout={handleLogout}
          onToggleMobileMenu={() => setIsMobileMenuOpen(prev => !prev)}
        />

        <main className="flex-1 p-3 sm:p-6 overflow-y-auto max-w-full">
          {userRole === 'client' || activeTab === 'clientPortal' ? (
            <ClientPortalView
              caseData={(userRole === 'client' && activeClientCase) ? activeClientCase : (roleFilteredCases.find(c => c.id === selectedCaseId) || roleFilteredCases[0] || cases[0])}
              documents={documents}
              messages={messages}
              appointments={appointments}
              payments={payments}
              openNewDocModal={() => setIsNewDocModalOpen(true)}
              openAppointmentModal={() => setIsAppointmentModalOpen(true)}
              openSignModal={() => setIsSignModalOpen(true)}
              openQuestionnaireModal={() => setIsQuestionnaireModalOpen(true)}
              openResumeBuildingModal={handleOpenResumeBuilding}
              activeNavTab={activeTab}
              onNavigateTab={navigateToTab}
              commViewMode={commViewMode}
              setCommViewMode={setCommViewMode}
              currentUser={currentUser}
              allCases={cases}
              onNewMessage={(newMsg) => setMessages(prev => [...prev, newMsg])}
            />
          ) : activeTab === 'dashboard' ? (
            selectedCaseId ? (() => {
              const targetCase = cases.find(c => c.id === selectedCaseId || c.caseNumber === selectedCaseId) ||
                roleFilteredCases.find(c => c.id === selectedCaseId || c.caseNumber === selectedCaseId) ||
                cases[0];
              if (!targetCase) {
                return (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    <p>Loading case workspace...</p>
                  </div>
                );
              }
              return (
                <CaseDetailView
                  key={targetCase.id || selectedCaseId}
                  caseData={targetCase}
                  documents={documents}
                  messages={messages}
                  onBack={() => {
                    setSelectedCaseId(null);
                    navigate('/cases');
                  }}
                  onUpdateStage={handleUpdateStage}
                  openAIAssistant={() => setIsAiModalOpen(true)}
                  openNewDocModal={() => setIsNewDocModalOpen(true)}
                  openNewRecommenderModal={() => setIsNewRecModalOpen(true)}
                  openResumeBuildingModal={handleOpenResumeBuilding}
                  userRole={userRole}
                  currentUser={currentUser}
                  onOpenReviews={() => navigateToTab('reviews')}
                  onUpdateDocStatus={handleUpdateDocStatus}
                  onUpdateCase={handleUpdateCase}
                />
              );
            })() : (
              <DashboardView
                cases={roleFilteredCases}
                tasks={tasks}
                documents={documents}
                onSelectCase={handleSelectCase}
                openNewCaseModal={() => setIsNewCaseModalOpen(true)}
                openAIAssistant={() => setIsAiModalOpen(true)}
                userRole={userRole}
                currentUser={currentUser}
                searchQuery={searchQuery}
                onNavigateTab={navigateToTab}
              />
            )
          ) : activeTab === 'cases' ? (
            selectedCaseId ? (() => {
              const targetCase = cases.find(c => c.id === selectedCaseId || c.caseNumber === selectedCaseId) ||
                roleFilteredCases.find(c => c.id === selectedCaseId || c.caseNumber === selectedCaseId) ||
                cases[0];
              if (!targetCase) {
                return (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    <p>Loading case workspace...</p>
                  </div>
                );
              }
              return (
                <CaseDetailView
                  key={targetCase.id || selectedCaseId}
                  caseData={targetCase}
                  documents={documents}
                  messages={messages}
                  onBack={() => {
                    setSelectedCaseId(null);
                    navigate('/cases');
                  }}
                  onUpdateStage={handleUpdateStage}
                  openAIAssistant={() => setIsAiModalOpen(true)}
                  openNewDocModal={() => setIsNewDocModalOpen(true)}
                  openNewRecommenderModal={() => setIsNewRecModalOpen(true)}
                  openResumeBuildingModal={handleOpenResumeBuilding}
                  userRole={userRole}
                  currentUser={currentUser}
                  onOpenReviews={() => navigateToTab('reviews')}
                  onUpdateDocStatus={handleUpdateDocStatus}
                  onUpdateCase={handleUpdateCase}
                />
              );
            })() : (
              <CasesListView
                cases={roleFilteredCases}
                onSelectCase={handleSelectCase}
                openNewCaseModal={() => setIsNewCaseModalOpen(true)}
                userRole={userRole}
                globalSearchQuery={searchQuery}
                onArchiveCase={handleArchiveCase}
                onDeleteCase={handleDeleteCase}
              />
            )
          ) : activeTab === 'clients' ? (
            <ClientsView 
              clients={clients} 
              userRole={userRole} 
              openNewCaseModal={() => setIsNewCaseModalOpen(true)} 
              onClientUpdated={handleClientUpdated}
            />
          ) : activeTab === 'adminManagement' ? (
            <AdminManagementView userRole={userRole} currentUser={currentUser} />
          ) : activeTab === 'tasks' ? (
            <TasksView
              tasks={tasks}
              userRole={userRole}
              currentUser={currentUser}
              cases={roleFilteredCases}
              onAddTask={(newTask) => setTasks(prev => [newTask, ...prev])}
              onTasksChange={setTasks}
            />
          ) : activeTab === 'documents' ? (
            <DocumentsView
              documents={documents}
              openNewDocModal={() => setIsNewDocModalOpen(true)}
              openAIAssistant={() => setIsAiModalOpen(true)}
              onUpdateDocStatus={handleUpdateDocStatus}
            />
          ) : activeTab === 'reviews' ? (
            <ReviewsView
              cases={roleFilteredCases}
              documents={documents}
              userRole={userRole}
              currentUser={currentUser}
              onSelectCase={handleSelectCase}
              openAIAssistant={() => setIsAiModalOpen(true)}
              onUpdateStage={handleUpdateStage}
              onUpdateCase={handleUpdateCase}
            />
          ) : activeTab === 'communication' ? (
            <CommunicationView 
              cases={roleFilteredCases} 
              messages={messages} 
              viewMode={commViewMode} 
              userRole={userRole}
              currentUser={currentUser}
              onNewMessage={(newMsg) => setMessages(prev => [...prev, newMsg])}
            />
          ) : activeTab === 'appointments' ? (
            <AppointmentsView
              appointments={appointments}
              setAppointments={setAppointments}
              clients={clients}
              userRole={userRole}
              openBookingModal={() => setIsAppointmentModalOpen(true)}
            />
          ) : activeTab === 'payments' ? (
            <PaymentsView payments={payments} cases={cases} />
          ) : activeTab === 'templates' ? (
            <TemplatesView 
              templates={templates} 
              cases={roleFilteredCases}
              onRefreshCases={async () => {
                const casesRes = await api.get('/cases');
                if (casesRes.success) setCases(casesRes.data.map(mapCaseData));
              }}
              openAIAssistant={() => setIsAiModalOpen(true)} 
            />
          ) : activeTab === 'reports' ? (
            <ReportsView />
          ) : activeTab === 'settings' ? (
            <SettingsView 
              activityLogs={activityLogs} 
              settings={systemSettings} 
              onSaveSettings={handleSaveSettings}
            />
          ) : null}
        </main>
      </div>

      {/* Global Modals */}
      <AIAssistantModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
      />

      <NewCaseModal
        isOpen={isNewCaseModalOpen && (userRole === 'superadmin' || userRole === 'admin')}
        onClose={() => setIsNewCaseModalOpen(false)}
        onAddCase={handleAddCase}
        onOpenResumeBuilding={handleOpenResumeBuilding}
        existingClients={clients}
      />

      <ResumeBuildingModal
        isOpen={isResumeBuildingModalOpen}
        onClose={() => setIsResumeBuildingModalOpen(false)}
        caseItem={resumeBuildingCase}
        onComplete={async () => {
          try {
            const casesRes = await api.get('/cases');
            if (casesRes.success) setCases(casesRes.data.map(mapCaseData));
            const docsRes = await api.get('/documents');
            if (docsRes.success) setDocuments(docsRes.data);
          } catch (e) {
            console.error(e);
          }
        }}
      />

      <NewDocModal
        isOpen={isNewDocModalOpen}
        onClose={() => setIsNewDocModalOpen(false)}
        onAddDoc={handleAddDoc}
        caseId={selectedCaseId || (userRole === 'client' ? (cases.find(c => c.clientEmail === currentUserEmail || c.clientId === currentUser?.id)?.id || cases[0]?.id) : cases[0]?.id)}
        cases={roleFilteredCases}
        userRole={userRole}
        currentUser={currentUser}
      />

      <NewRecommenderModal
        isOpen={isNewRecModalOpen}
        onClose={() => setIsNewRecModalOpen(false)}
        onAddRecommender={handleAddRecommender}
        caseId={selectedCaseId || cases[0]?.id}
      />

      <AppointmentBookingModal
        isOpen={isAppointmentModalOpen}
        onClose={() => setIsAppointmentModalOpen(false)}
        clients={clients}
        clientName={userRole === 'client' ? (currentUser?.name || cases[0]?.clientName) : (roleFilteredCases.find(c => c.id === selectedCaseId)?.clientName || clients[0]?.name || '')}
        clientEmail={userRole === 'client' ? (currentUser?.email || cases[0]?.clientEmail) : (roleFilteredCases.find(c => c.id === selectedCaseId)?.clientEmail || clients[0]?.email || '')}
        onBookAppointment={handleBookAppointment}
      />

      <ElectronicSignatureModal
        isOpen={isSignModalOpen}
        onClose={() => setIsSignModalOpen(false)}
        clientName={currentUser?.name || roleFilteredCases.find(c => c.id === selectedCaseId)?.clientName || cases[0]?.clientName || 'Client'}
        onSignComplete={() => {
          const activeCase = (userRole === 'client' && activeClientCase) ? activeClientCase : (roleFilteredCases.find(c => c.id === selectedCaseId) || cases[0]);
          if (activeCase?.id) {
            const adminKey = `workflow_stage_tasks_${activeCase.id}`;
            try {
              const saved = localStorage.getItem(adminKey) || (activeCase.caseNumber ? localStorage.getItem(`workflow_stage_tasks_${activeCase.caseNumber}`) : null);
              if (saved) {
                const stages = JSON.parse(saved);
                const updated = stages.map((st: any) => ({
                  ...st,
                  tasks: st.tasks.map((t: any) => {
                    if ((t.id === 'st1-3' || t.id === 'st3-4') && (t.status === 'Awaiting Client' || t.status === 'Not Started' || t.status === 'Revision Required')) {
                      return { ...t, status: 'Under Review' };
                    }
                    return t;
                  })
                }));
                const serialized = JSON.stringify(updated);
                localStorage.setItem(adminKey, serialized);
                if (activeCase.caseNumber) localStorage.setItem(`workflow_stage_tasks_${activeCase.caseNumber}`, serialized);

                window.dispatchEvent(new CustomEvent('workflow_task_updated', {
                  detail: { caseId: activeCase.id, caseNumber: activeCase.caseNumber, newStatus: 'Under Review' }
                }));
                try {
                  const bc = new BroadcastChannel('jurisflow_workflow_sync');
                  bc.postMessage({ caseId: activeCase.id, caseNumber: activeCase.caseNumber, newStatus: 'Under Review' });
                  setTimeout(() => { try { bc.close(); } catch {} }, 1000);
                } catch {}

                const caseIdentifier = activeCase.caseNumber || activeCase.id;
                if (caseIdentifier) {
                  api.patch(`/cases/${caseIdentifier}/workflow-tasks`, {
                    workflowTasks: updated
                  }).catch(() => {});
                }
              }
            } catch {}
          }
        }}
      />

      <USCISFormQuestionnaireModal
        isOpen={isQuestionnaireModalOpen}
        onClose={() => setIsQuestionnaireModalOpen(false)}
        clientName={currentUser?.name || roleFilteredCases.find(c => c.id === selectedCaseId)?.clientName || cases[0]?.clientName || 'Client'}
        caseData={roleFilteredCases.find(c => c.id === selectedCaseId) || roleFilteredCases[0] || cases[0]}
        onSave={() => {
          const activeCase = (userRole === 'client' && activeClientCase) ? activeClientCase : (roleFilteredCases.find(c => c.id === selectedCaseId) || cases[0]);
          if (activeCase?.id) {
            const adminKey = `workflow_stage_tasks_${activeCase.id}`;
            try {
              const saved = localStorage.getItem(adminKey) || (activeCase.caseNumber ? localStorage.getItem(`workflow_stage_tasks_${activeCase.caseNumber}`) : null);
              if (saved) {
                const stages = JSON.parse(saved);
                const updated = stages.map((st: any) => ({
                  ...st,
                  tasks: st.tasks.map((t: any) => {
                    if ((t.id === 'st1-1' || t.id === 'st3-1') && (t.status === 'Awaiting Client' || t.status === 'Not Started' || t.status === 'Revision Required')) {
                      return { ...t, status: 'Under Review' };
                    }
                    return t;
                  })
                }));
                const serialized = JSON.stringify(updated);
                localStorage.setItem(adminKey, serialized);
                if (activeCase.caseNumber) localStorage.setItem(`workflow_stage_tasks_${activeCase.caseNumber}`, serialized);

                window.dispatchEvent(new CustomEvent('workflow_task_updated', {
                  detail: { caseId: activeCase.id, caseNumber: activeCase.caseNumber, newStatus: 'Under Review' }
                }));
                try {
                  const bc = new BroadcastChannel('jurisflow_workflow_sync');
                  bc.postMessage({ caseId: activeCase.id, caseNumber: activeCase.caseNumber, newStatus: 'Under Review' });
                  setTimeout(() => { try { bc.close(); } catch {} }, 1000);
                } catch {}

                const caseIdentifier = activeCase.caseNumber || activeCase.id;
                if (caseIdentifier) {
                  api.patch(`/cases/${caseIdentifier}/workflow-tasks`, {
                    workflowTasks: updated
                  }).catch(() => {});
                }
              }
            } catch {}
          }
        }}
      />
    </div>
  );
}



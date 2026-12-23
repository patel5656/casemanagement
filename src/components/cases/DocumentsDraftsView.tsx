import React, { useState, useEffect, useRef } from 'react';
import { 
  Folder,
  Mail, 
  FileText, 
  Upload, 
  RefreshCw, 
  ExternalLink, 
  Link2, 
  File, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ChevronRight, 
  ChevronDown,
  Search,
  Filter,
  Download,
  Eye,
  MoreVertical,
  Check,
  Plus,
  Paperclip,
  X,
  Lock,
  FilePlus,
  Sparkles,
  Info,
  ShieldCheck
} from 'lucide-react';
import { CaseItem, UserRole } from '../../types';
import { 
  ClientDriveFolder, 
  DriveItem, 
  getCaseDriveFolder, 
  saveCaseDriveFolder, 
  connectExistingDriveFolder, 
  addFileToCaseDrive,
  createGoogleDocDraft,
  attachFileToTask,
  updateDriveFileStatus,
  getAllAvailableTasks,
  updateClientSharingEmail,
  retryDriveFolderSetup,
  DEFAULT_NIW_SUBFOLDERS 
} from '../../services/driveService';
import { downloadDocumentFile } from '../../utils/downloadHelper';

interface DocumentsDraftsViewProps {
  caseData: CaseItem;
  userRole?: UserRole;
  onPreviewDoc?: (doc: any) => void;
}

export const DocumentsDraftsView: React.FC<DocumentsDraftsViewProps> = ({
  caseData,
  userRole = 'admin',
  onPreviewDoc
}) => {
  const [driveFolder, setDriveFolder] = useState<ClientDriveFolder>(() => getCaseDriveFolder(caseData));
  const [selectedSubfolder, setSelectedSubfolder] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  
  // Modals
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [existingUrlInput, setExistingUrlInput] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isEditEmailModalOpen, setIsEditEmailModalOpen] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState(caseData.clientEmail || '');
  const [resendStatusMsg, setResendStatusMsg] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Upload modal with explicit destination (Callout C3)
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadDestinationFolder, setUploadDestinationFolder] = useState<string>('WORK PRODUCT');
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadTaskId, setUploadTaskId] = useState<string>('');
  const [uploadStatus, setUploadStatus] = useState<'Approved' | 'Verified' | 'Pending Review' | 'Draft'>('Verified');
  const [isDragging, setIsDragging] = useState(false);

  // Create Google Doc Draft modal (Callout C3)
  const [isCreateDraftModalOpen, setIsCreateDraftModalOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDestinationFolder, setDraftDestinationFolder] = useState<string>('WORK PRODUCT');
  const [draftTaskId, setDraftTaskId] = useState<string>('');

  // Attach existing file to task modal
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);
  const [attachTargetFile, setAttachTargetFile] = useState<DriveItem | null>(null);
  const [attachTaskId, setAttachTaskId] = useState<string>('');

  // Admin permission alert modal
  const [isAdminAlertOpen, setIsAdminAlertOpen] = useState(false);

  const fileInputModalRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = userRole === 'admin' || userRole === 'superadmin';
  const availableTasks = getAllAvailableTasks(caseData);

  useEffect(() => {
    setDriveFolder(getCaseDriveFolder(caseData));
  }, [caseData]);

  // Sync with case updates
  useEffect(() => {
    const handleDriveUpdated = (e: any) => {
      if (e.detail && (e.detail.caseId === caseData.id || e.detail.caseNumber === caseData.caseNumber)) {
        setDriveFolder(e.detail);
      }
    };
    window.addEventListener('case_drive_updated', handleDriveUpdated);
    return () => window.removeEventListener('case_drive_updated', handleDriveUpdated);
  }, [caseData.id, caseData.caseNumber]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // C1: Refresh changes with visual confirmation
  const handleRefreshFromDrive = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      const refreshed = getCaseDriveFolder(caseData);
      refreshed.lastSynced = 'Just now';
      refreshed.status = 'connected';
      saveCaseDriveFolder(refreshed);
      setDriveFolder({ ...refreshed });
      setIsRefreshing(false);
      showToast('Successfully refreshed changes and verified Google Drive synchronization.');
    }, 600);
  };

  // C1: Admin-only folder change check
  const handleOpenConnectModal = () => {
    if (!isAdmin) {
      setIsAdminAlertOpen(true);
      return;
    }
    setExistingUrlInput(driveFolder.folderUrl || '');
    setIsConnectModalOpen(true);
  };

  const handleConnectExisting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setIsAdminAlertOpen(true);
      return;
    }
    if (!existingUrlInput.trim()) return;
    const updated = connectExistingDriveFolder(caseData, existingUrlInput);
    setDriveFolder({ ...updated });
    setIsConnectModalOpen(false);
    setExistingUrlInput('');
    showToast(`Google Drive folder re-pointed and connected to ${updated.folderName}`);
  };

  const handleUpdateAndResendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmailInput.trim()) return;
    const updated = updateClientSharingEmail(caseData, newEmailInput.trim());
    caseData.clientEmail = newEmailInput.trim();
    setDriveFolder({ ...updated });
    setResendStatusMsg(`Invitation successfully resent to ${newEmailInput.trim()} with Viewer access.`);
    setTimeout(() => {
      setIsEditEmailModalOpen(false);
      setResendStatusMsg(null);
      showToast(`Sharing invitation resent to ${newEmailInput.trim()}`);
    }, 1500);
  };

  // Open Upload modal with destination pre-set (C3)
  const handleOpenUploadModal = () => {
    setUploadDestinationFolder(selectedSubfolder || 'WORK PRODUCT');
    setUploadFiles([]);
    setUploadTaskId('');
    setUploadStatus('Verified');
    setIsUploadModalOpen(true);
  };

  const handleConfirmUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      alert('Please select at least one file to upload.');
      return;
    }

    const matchedTask = availableTasks.find(t => t.id === uploadTaskId);

    for (let i = 0; i < uploadFiles.length; i++) {
      const file = uploadFiles[i];
      addFileToCaseDrive(caseData, {
        name: file.name,
        size: file.size,
        folder: uploadDestinationFolder,
        linkedTaskId: uploadTaskId || undefined,
        linkedTaskTitle: matchedTask?.name,
        status: uploadStatus
      });
    }

    const updated = getCaseDriveFolder(caseData);
    setDriveFolder({ ...updated });
    setIsUploadModalOpen(false);
    setUploadFiles([]);
    showToast(`Uploaded ${uploadFiles.length} file(s) into destination "${uploadDestinationFolder}".`);
  };

  // Open Create Draft modal with destination pre-set (C3)
  const handleOpenCreateDraftModal = () => {
    setDraftDestinationFolder(selectedSubfolder || 'WORK PRODUCT');
    setDraftTitle('');
    setDraftTaskId('');
    setIsCreateDraftModalOpen(true);
  };

  const handleConfirmCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim()) {
      alert('Please enter a draft title.');
      return;
    }

    const matchedTask = availableTasks.find(t => t.id === draftTaskId);
    const newDoc = createGoogleDocDraft(caseData, {
      name: draftTitle.trim(),
      folder: draftDestinationFolder,
      linkedTaskId: draftTaskId || undefined,
      linkedTaskTitle: matchedTask?.name
    });

    const updated = getCaseDriveFolder(caseData);
    setDriveFolder({ ...updated });
    setIsCreateDraftModalOpen(false);
    showToast(`Created draft "${newDoc.name}" in "${draftDestinationFolder}". Opening in Google Docs...`);

    // Open Google Docs in new tab
    if (newDoc.googleDocsUrl) {
      window.open(newDoc.googleDocsUrl, '_blank', 'noopener,noreferrer');
    }
  };

  // Attach existing file to task
  const handleOpenAttachModal = (file: DriveItem) => {
    setAttachTargetFile(file);
    setAttachTaskId(file.linkedTaskId || '');
    setIsAttachModalOpen(true);
  };

  const handleConfirmAttachTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachTargetFile) return;

    const matchedTask = availableTasks.find(t => t.id === attachTaskId);
    const updated = attachFileToTask(
      caseData,
      attachTargetFile.id,
      attachTaskId,
      matchedTask?.name || ''
    );
    setDriveFolder({ ...updated });
    setIsAttachModalOpen(false);
    setAttachTargetFile(null);
    showToast(`Attached "${attachTargetFile.name}" to task "${matchedTask?.name || 'Selected Task'}".`);
  };

  // Change review status for a file (C5)
  const handleChangeFileStatus = (fileId: string, newStatus: any) => {
    const updated = updateDriveFileStatus(caseData, fileId, newStatus);
    setDriveFolder({ ...updated });
    showToast(`Updated document review status to ${newStatus}.`);
  };

  // C4 Filter calculations
  const totalFilesInCurrentFolder = driveFolder.files.filter(f => {
    if (selectedSubfolder && f.folder !== selectedSubfolder) return false;
    return true;
  });

  const displayedFiles = totalFilesInCurrentFolder.filter(f => {
    if (searchTerm.trim() && !f.name.toLowerCase().includes(searchTerm.toLowerCase().trim())) return false;
    if (selectedTypeFilter !== 'all') {
      const lowerName = f.name.toLowerCase();
      if (selectedTypeFilter === 'pdf' && f.type !== 'pdf' && !lowerName.endsWith('.pdf')) return false;
      if (selectedTypeFilter === 'gdoc' && f.type !== 'gdoc' && !lowerName.endsWith('.gdoc')) return false;
      if (selectedTypeFilter === 'docx' && !lowerName.endsWith('.docx') && !lowerName.endsWith('.doc')) return false;
      if (selectedTypeFilter === 'image' && !lowerName.match(/\.(png|jpe?g|webp|gif)$/i)) return false;
    }
    return true;
  });

  const isFilterActive = selectedTypeFilter !== 'all' || searchTerm.trim().length > 0;
  const hiddenCountByFilter = totalFilesInCurrentFolder.length - displayedFiles.length;
  const hasGdocHiddenByPdfFilter = selectedTypeFilter === 'pdf' && totalFilesInCurrentFolder.some(f => f.type === 'gdoc' || f.name.toLowerCase().endsWith('.gdoc'));


  // C5: Clean modification dates without extra text such as "me" or usernames
  const cleanModifiedDate = (rawDate?: string): string => {
    if (!rawDate) return '—';
    return rawDate.replace(/\s+(me|[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|[a-zA-Z0-9_]+)$/i, '').trim();
  };

  // C5: Document review status must agree with the linked task's review status
  const getAgreedReviewStatus = (file: DriveItem): string => {
    if (file.linkedTaskId) {
      const taskKey = 'task_status_' + (caseData.id || caseData.caseNumber) + '_' + file.linkedTaskId;
      const taskStatus = localStorage.getItem(taskKey);
      if (taskStatus) {
        if (taskStatus === 'Approved/Completed') return 'Approved';
        if (taskStatus === 'Under Review') return 'Under Review';
        if (taskStatus === 'Revision Required') return 'Needs Revision';
        if (taskStatus === 'Submitted') return 'Submitted';
        if (taskStatus === 'Awaiting Client' || taskStatus === 'Not Started') return 'Draft';
      }
    }
    return file.status || 'Verified';
  };

  const clientFacingName = driveFolder.folderName || `${caseData.clientName || 'Verification Client'} (${caseData.caseNumber || 'NIW-2026-003'})`;
  const assignedStaffName = caseData.assignedWriter || 'Petition Drafter 1';
  const subfoldersList = driveFolder.subfolders && driveFolder.subfolders.length > 0 
    ? driveFolder.subfolders 
    : DEFAULT_NIW_SUBFOLDERS;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* C1: Compact Connection Summary */}
      <div className="bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-950 text-white p-4 sm:p-5 rounded-2xl shadow-sm border border-blue-900/60">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            {/* Verified Account & Status Pill */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Connected to Babel Google Drive</span>
              </span>
              <span className="text-xs text-slate-300">
                Synced with <strong className="text-white">{driveFolder.ownerAccount}</strong>
              </span>
            </div>

            {/* Folder & Active Count */}
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2 truncate">
              <span className="truncate">{clientFacingName}</span>
              <span className="text-xs text-blue-200 font-normal shrink-0">
                ({driveFolder.files.length} active documents)
              </span>
            </h2>

            {/* Client, Staff & Sync Info */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300 pt-0.5">
              <span className="inline-flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <span>👤 Client:</span>
                  <strong className="text-white">{driveFolder.clientEmail || caseData.clientEmail || 'client@example.com'}</strong>
                  <span className="text-slate-400 font-normal">(Viewer/Contributor)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNewEmailInput(driveFolder.clientEmail || caseData.clientEmail || '');
                    setIsEditEmailModalOpen(true);
                  }}
                  className="px-2 py-0.5 rounded text-[10px] bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer transition-colors border border-white/20"
                  title="Correct client email and resend Google Drive sharing invite"
                >
                  Edit Email & Resend Invite
                </button>
              </span>
              <span className="text-slate-500">•</span>
              <span className="inline-flex items-center gap-1">
                <span>👥 Assigned Staff:</span>
                <strong className="text-white">{assignedStaffName}</strong>
                <span className="text-slate-400 font-normal">(Editor)</span>
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-300">
                Synced: <strong className="text-emerald-300">{driveFolder.lastSynced}</strong>
              </span>
            </div>
          </div>

          {/* Action Buttons: Refresh, Connect Folder (Admin-only), Open Drive */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleRefreshFromDrive}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border border-white/10"
              title="Refresh changes from Google Drive"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-400' : ''}`} />
              <span>Refresh Changes</span>
            </button>

            {/* Connect Folder: Admin-only indicator */}
            <button
              onClick={handleOpenConnectModal}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm ${
                isAdmin 
                  ? 'bg-blue-600 hover:bg-blue-500 text-white' 
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
              }`}
              title={isAdmin ? "Connect an existing Google Drive folder" : "Admin only: Only administrators can modify Google Drive folder link"}
            >
              {isAdmin ? (
                <Link2 className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>Connect Folder</span>
              {!isAdmin && <span className="text-[10px] text-amber-300 bg-amber-900/50 px-1 rounded">Admin</span>}
            </button>

            <a
              href={driveFolder.folderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
              title="Open client folder in Google Drive"
            >
              <span>Open Drive</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-600" />
            </a>
          </div>
        </div>
      </div>

      {/* C3: Breadcrumb Navigation & Action Bar with Destination Clarity */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium overflow-x-auto py-1">
            <button
              onClick={() => setSelectedSubfolder(null)}
              className="hover:text-blue-600 transition-colors flex items-center gap-1 cursor-pointer font-bold text-slate-500"
            >
              <span>My Drive</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button
              onClick={() => setSelectedSubfolder(null)}
              className={`hover:text-blue-600 transition-colors cursor-pointer font-bold ${!selectedSubfolder ? 'text-blue-600' : 'text-slate-600'}`}
            >
              {clientFacingName}
            </button>
            {selectedSubfolder && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {selectedSubfolder}
                </span>
              </>
            )}
          </div>

          {/* C3 Action Buttons: Create Draft & Upload into Drive with Destination Visibility */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenCreateDraftModal}
              className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors border border-slate-300/80 flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Create a new Google Doc draft directly in client Drive"
            >
              <FilePlus className="w-4 h-4 text-blue-600" />
              <span>Create Draft</span>
            </button>

            <button
              type="button"
              onClick={handleOpenUploadModal}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
              title="Upload files and show destination folder before upload"
            >
              <Upload className="w-4 h-4" />
              <span>Upload into Drive</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search files in client drive folder..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-8 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          <div>
            <select
              value={selectedTypeFilter}
              onChange={(e) => setSelectedTypeFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
            >
              <option value="all">All File Types</option>
              <option value="pdf">PDF Documents (.pdf)</option>
              <option value="docx">Word Documents (.docx, .doc)</option>
              <option value="gdoc">Google Docs & Drafts (.gdoc)</option>
              <option value="image">Images (.png, .jpg)</option>
            </select>
          </div>
        </div>

        {/* Filter Active Notice Banner */}
        {isFilterActive && (
          <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>
                Filter active ({selectedTypeFilter === 'pdf' ? 'PDF Documents' : selectedTypeFilter === 'gdoc' ? 'Google Docs & Drafts' : 'Type Filter'}{searchTerm ? ` + "${searchTerm}"` : ''}): Showing <strong>{displayedFiles.length}</strong> of <strong>{totalFilesInCurrentFolder.length}</strong> files.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedTypeFilter('all');
                setSearchTerm('');
              }}
              className="font-bold text-blue-700 hover:text-blue-900 underline cursor-pointer shrink-0"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* C2: Compact Folder List/Tree */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500">
            CLIENT SUBFOLDERS ({subfoldersList.length})
          </h3>
          {selectedSubfolder && (
            <button
              onClick={() => setSelectedSubfolder(null)}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold cursor-pointer underline flex items-center gap-1"
            >
              <span>Show All Folders</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {subfoldersList.map((subfolder) => {
            const isSelected = selectedSubfolder === subfolder;
            const count = driveFolder.files.filter(f => f.folder === subfolder).length;

            return (
              <button
                key={subfolder}
                type="button"
                onClick={() => setSelectedSubfolder(isSelected ? null : subfolder)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                  isSelected 
                    ? 'bg-blue-50/90 border-2 border-blue-500 text-blue-900 shadow-xs ring-1 ring-blue-500/20' 
                    : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/80 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    isSelected ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    <Folder className="w-4 h-4 fill-current opacity-80" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold truncate leading-tight" title={subfolder}>
                      {subfolder}
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      {count} {count === 1 ? 'file' : 'files'}
                    </span>
                  </div>
                </div>
                <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${isSelected ? 'text-blue-600 rotate-90' : 'text-slate-400'}`} />
              </button>
            );
          })}
        </div>
      </div>

      {/* C5: Simplified Columns & Files Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-900 text-sm">
              {selectedSubfolder ? `Files in "${selectedSubfolder}"` : 'Files in Drive'}
            </h3>
            <span className="text-xs text-slate-400 font-semibold">({displayedFiles.length})</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>Direct Google Drive Sync</span>
            {selectedSubfolder && (
              <button
                type="button"
                onClick={() => setSelectedSubfolder(null)}
                className="text-blue-600 hover:text-blue-800 font-semibold underline cursor-pointer"
              >
                Show All Folders
              </button>
            )}
          </div>
        </div>

        {/* C4: Filter Clarity Alert Box when filter hides existing files */}
        {isFilterActive && displayedFiles.length === 0 && totalFilesInCurrentFolder.length > 0 && (
          <div className="m-4 p-5 rounded-xl bg-amber-50/80 border border-amber-200 text-left space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Filter className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-amber-950 uppercase tracking-wide">
                  FILTER CLARITY: Files Exist But Hidden By Active Filter
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed">
                  {selectedSubfolder 
                    ? `Folder "${selectedSubfolder}" has ${totalFilesInCurrentFolder.length} ${totalFilesInCurrentFolder.length === 1 ? 'file' : 'files'}` 
                    : `Your current view has ${totalFilesInCurrentFolder.length} documents`}, 
                  {hasGdocHiddenByPdfFilter ? ' including Google Docs & Drafts' : ''}, 
                  but your active filter <strong>("{selectedTypeFilter === 'pdf' ? 'PDF Documents' : selectedTypeFilter === 'gdoc' ? 'Google Docs & Drafts' : searchTerm}")</strong> hides them. 
                  <strong className="block pt-0.5">This is not a missing-file bug.</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pl-11">
              <button
                type="button"
                onClick={() => {
                  setSelectedTypeFilter('all');
                  setSearchTerm('');
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </button>
              <span className="text-[11px] text-amber-700">Click to view all {totalFilesInCurrentFolder.length} documents</span>
            </div>
          </div>
        )}

        {/* Files Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3.5">DOCUMENT NAME</th>
                <th className="px-5 py-3.5">REVIEW STATUS</th>
                {!selectedSubfolder && <th className="px-5 py-3.5">SUBFOLDER</th>}
                <th className="px-5 py-3.5">LAST MODIFIED</th>
                <th className="px-5 py-3.5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedFiles.map((file) => {
                const isGdoc = file.type === 'gdoc' || file.name.toLowerCase().endsWith('.gdoc');
                const isPdf = file.type === 'pdf' || file.name.toLowerCase().endsWith('.pdf');
                const isDocx = file.name.toLowerCase().endsWith('.docx') || file.name.toLowerCase().endsWith('.doc');
                const isImage = file.name.toLowerCase().match(/\.(png|jpe?g|webp|gif)$/i);
                const reviewStatus = getAgreedReviewStatus(file);
                const cleanDate = cleanModifiedDate(file.dateModified);

                return (
                  <tr key={file.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* 1. DOCUMENT NAME (with secondary owner and file size) */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                          isGdoc 
                            ? 'bg-blue-50 text-blue-700 border-blue-200' 
                            : isDocx
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : isImage
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (isGdoc) {
                                window.open(file.googleDocsUrl || `https://docs.google.com/document/create?title=${encodeURIComponent(file.name)}`, '_blank', 'noopener,noreferrer');
                              } else if (onPreviewDoc) {
                                onPreviewDoc({ 
                                  id: file.id, 
                                  title: file.name, 
                                  fileName: file.name, 
                                  fileUrl: file.downloadUrl, 
                                  status: reviewStatus 
                                });
                              }
                            }}
                            className="font-bold text-slate-900 text-xs hover:text-blue-600 transition-colors text-left block truncate cursor-pointer"
                            title={`Open ${file.name}`}
                          >
                            {file.name}
                          </button>
                          
                          {/* Secondary details: Owner & File Size (C5) */}
                          <div className="flex items-center gap-2 text-[10px] text-slate-400">
                            <span>Owner: <strong className="text-slate-600">{file.owner}</strong></span>
                            <span>•</span>
                            <span className="font-mono">{file.fileSize}</span>
                            {file.linkedTaskTitle && (
                              <>
                                <span>•</span>
                                <span className="text-blue-600 font-medium truncate max-w-[150px]">Task: {file.linkedTaskTitle}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 2. REVIEW STATUS (C5: Agrees with linked task's review status) */}
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                        reviewStatus === 'Approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : reviewStatus === 'Verified'
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : reviewStatus === 'Under Review'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : reviewStatus === 'Needs Revision'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : reviewStatus === 'Submitted'
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : 'bg-purple-50 text-purple-700 border-purple-200'
                      }`}>
                        {reviewStatus === 'Approved' && <Check className="w-3 h-3 text-emerald-600" />}
                        {reviewStatus === 'Verified' && <CheckCircle2 className="w-3 h-3 text-sky-600" />}
                        {reviewStatus === 'Needs Revision' && <AlertCircle className="w-3 h-3 text-rose-600" />}
                        {reviewStatus}
                      </span>
                    </td>

                    {/* 3. SUBFOLDER (Show subfolder in all-documents view) */}
                    {!selectedSubfolder && (
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedSubfolder(file.folder)}
                          className="text-xs text-slate-700 font-medium hover:text-blue-600 transition-colors cursor-pointer text-left flex items-center gap-1"
                          title={`Filter by subfolder "${file.folder}"`}
                        >
                          <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[140px]">{file.folder}</span>
                        </button>
                      </td>
                    )}

                    {/* 4. LAST MODIFIED (Clean dates without "me" or extra text) */}
                    <td className="px-5 py-3.5">
                      <span className="text-xs text-slate-700 font-medium">{cleanDate}</span>
                    </td>

                    {/* 5. ACTIONS: Open in Google Docs / View / Download */}
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {isGdoc ? (
                          <>
                            <a
                              href={file.googleDocsUrl || `https://docs.google.com/document/create?title=${encodeURIComponent(file.name)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors"
                              title="Open in Google Docs"
                            >
                              <span>Open in Google Docs</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleOpenAttachModal(file)}
                              className="inline-flex items-center gap-1 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                              title="Attach this draft to a case task"
                            >
                              <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                            </button>
                          </>
                        ) : (
                          <>
                            {onPreviewDoc && (
                              <button
                                type="button"
                                onClick={() => onPreviewDoc({ 
                                  id: file.id, 
                                  title: file.name, 
                                  fileName: file.name, 
                                  fileUrl: file.downloadUrl, 
                                  status: reviewStatus
                                })}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                                title="View supporting PDF or document"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-500" />
                                <span>View</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={async () => {
                                const res = await downloadDocumentFile({
                                  name: file.name,
                                  fileUrl: file.downloadUrl,
                                  category: file.folder,
                                  uploadedBy: file.owner,
                                  uploadedAt: file.dateModified,
                                  status: reviewStatus
                                });
                                if (res.success) {
                                  showToast(`Downloaded "${file.name}"`);
                                }
                              }}
                              className="inline-flex items-center gap-1 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                              title="Download document"
                            >
                              <Download className="w-3.5 h-3.5 text-slate-500" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenAttachModal(file)}
                              className="inline-flex items-center gap-1 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                              title="Attach file to a case task"
                            >
                              <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Empty state when genuine 0 files */}
        {displayedFiles.length === 0 && totalFilesInCurrentFolder.length === 0 && (
          <div className="p-8 text-center text-slate-500 text-xs space-y-2">
            <Folder className="w-8 h-8 mx-auto text-slate-300" />
            <p>No files found in "{selectedSubfolder || 'this folder'}". Click "Upload into Drive" to add documents.</p>
          </div>
        )}
      </div>

      {/* C3 MODAL: Upload into Google Drive with Explicit Destination */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 text-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>Upload into Google Drive</span>
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Show destination before upload. Uploaded files sync directly to Google Drive.
                </p>
              </div>
              <button 
                onClick={() => setIsUploadModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmUpload} className="space-y-4">
              {/* Destination Folder Selection */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Destination Subfolder *
                </label>
                <select
                  value={uploadDestinationFolder}
                  onChange={(e) => setUploadDestinationFolder(e.target.value)}
                  className="w-full p-2.5 bg-blue-50 border border-blue-200 text-blue-900 font-bold rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  {subfoldersList.map((sf) => (
                    <option key={sf} value={sf}>
                      📁 {sf}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Files will be placed directly in <strong>{uploadDestinationFolder}</strong> inside client Google Drive.
                </p>
              </div>

              {/* File Selection Dropzone */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Select Files *
                </label>
                <div 
                  onClick={() => fileInputModalRef.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      setUploadFiles(Array.from(e.dataTransfer.files));
                    }
                  }}
                  className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                    isDragging ? 'border-blue-500 bg-blue-50' : 'border-slate-300 hover:border-slate-400 bg-slate-50'
                  }`}
                >
                  <input
                    type="file"
                    ref={fileInputModalRef}
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        setUploadFiles(Array.from(e.target.files));
                      }
                    }}
                  />
                  <Upload className="w-6 h-6 mx-auto text-slate-400 mb-1" />
                  <span className="text-xs font-semibold text-slate-700 block">
                    Click to browse or drag and drop files here
                  </span>
                  <span className="text-[10px] text-slate-400">PDF, Word, or Google Docs formats accepted</span>
                </div>

                {uploadFiles.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">Selected ({uploadFiles.length}):</span>
                    {uploadFiles.map((f, idx) => (
                      <div key={idx} className="flex items-center justify-between p-1.5 rounded bg-slate-100 text-slate-800 text-[11px]">
                        <span className="truncate">{f.name}</span>
                        <span className="text-slate-400 text-[10px] shrink-0 font-mono">
                          {(f.size / (1024 * 1024)).toFixed(1)} MB
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Attach to Task Dropdown (C3) */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Attach to Stage Task (Optional)
                </label>
                <select
                  value={uploadTaskId}
                  onChange={(e) => setUploadTaskId(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- No specific task attachment --</option>
                  {availableTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      [{task.id}] {task.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Document Review Status (C5) */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Review Status
                </label>
                <select
                  value={uploadStatus}
                  onChange={(e) => setUploadStatus(e.target.value as any)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="Verified">Verified</option>
                  <option value="Approved">Approved</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Draft">Draft</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadFiles.length === 0}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm cursor-pointer disabled:opacity-50"
                >
                  Upload into Drive
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* C3 MODAL: Create Google Doc Draft with Destination Clarity */}
      {isCreateDraftModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 text-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FilePlus className="w-4 h-4 text-blue-600" />
                  <span>Create Live Google Doc Draft</span>
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Create a live collaborative document directly in client Google Drive and optionally link to a task.
                </p>
              </div>
              <button 
                onClick={() => setIsCreateDraftModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmCreateDraft} className="space-y-4">
              {/* Destination Subfolder */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Destination Subfolder *
                </label>
                <select
                  value={draftDestinationFolder}
                  onChange={(e) => setDraftDestinationFolder(e.target.value)}
                  className="w-full p-2.5 bg-blue-50 border border-blue-200 text-blue-900 font-bold rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
                >
                  {subfoldersList.map((sf) => (
                    <option key={sf} value={sf}>
                      📁 {sf}
                    </option>
                  ))}
                </select>
              </div>

              {/* Draft Document Name */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Document Draft Title *
                </label>
                <input
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g. Petition Memorandum Draft (Dhanasar Prongs 1-3)"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
                
                {/* Suggestions */}
                <div className="mt-2 flex flex-wrap gap-1">
                  <span className="text-[10px] text-slate-400 self-center mr-1">Templates:</span>
                  {[
                    'Petition Memorandum Draft',
                    'Proposed Endeavor Statement',
                    'Recommendation Letter 1',
                    'Dhanasar Prong 2 Brief'
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setDraftTitle(tpl)}
                      className="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 py-0.5 rounded cursor-pointer transition-colors"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Attach to Task Dropdown */}
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Attach to Stage Task (Optional)
                </label>
                <select
                  value={draftTaskId}
                  onChange={(e) => setDraftTaskId(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- No specific task attachment --</option>
                  {availableTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      [{task.id}] {task.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateDraftModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Create & Open in Google Docs</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attach Existing File to Task Modal */}
      {isAttachModalOpen && attachTargetFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 text-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-blue-600" />
                  <span>Attach File to Task</span>
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Link <strong>{attachTargetFile.name}</strong> to a specific case workflow task.
                </p>
              </div>
              <button 
                onClick={() => { setIsAttachModalOpen(false); setAttachTargetFile(null); }}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmAttachTask} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Select Stage Task
                </label>
                <select
                  value={attachTaskId}
                  onChange={(e) => setAttachTaskId(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="">-- Remove attachment / None --</option>
                  {availableTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      [{task.id}] {task.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => { setIsAttachModalOpen(false); setAttachTargetFile(null); }}
                  className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  Save Linkage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* C1 MODAL: Connect Existing Google Drive Folder (Admin Only) */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 text-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                    Admin Authorization Active
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1">Connect Existing Google Drive Folder</h3>
                <p className="text-slate-500 mt-0.5">
                  Connect an existing client folder without creating duplicates.
                </p>
              </div>
              <button 
                onClick={() => setIsConnectModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConnectExisting} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Google Drive Folder URL or Folder ID *
                </label>
                <input
                  type="text"
                  required
                  value={existingUrlInput}
                  onChange={(e) => setExistingUrlInput(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/1abc... or 1abc..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-xs"
                />
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 text-[11px] leading-relaxed">
                <strong>Preserve existing folder structure:</strong> Connecting this folder maps all client subfolders and documents directly to this case file in JurisFlow without duplicating files.
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  Connect Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Permission Alert Modal */}
      {isAdminAlertOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-slate-200 text-xs space-y-3 text-center">
            <div className="w-10 h-10 mx-auto rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Admin-Only Folder Changes</h3>
            <p className="text-slate-600 text-xs">
              Only Babel administrators have permissions to modify Google Drive folder mappings. Please contact an administrator to re-point this folder.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsAdminAlertOpen(false)}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Email & Resend Invite Modal */}
      {isEditEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 text-xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-600" />
                  <span>Edit Client Email & Resend Invite</span>
                </h3>
                <p className="text-slate-500 mt-0.5">
                  Update client Google Drive sharing address and resend permissions.
                </p>
              </div>
              <button 
                onClick={() => setIsEditEmailModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateAndResendInvite} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Client Google Drive Account Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmailInput}
                  onChange={(e) => setNewEmailInput(e.target.value)}
                  placeholder="client.name@gmail.com"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>

              {resendStatusMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{resendStatusMsg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditEmailModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm cursor-pointer"
                >
                  Save & Resend Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

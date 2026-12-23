import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Folder } from 'lucide-react';
import { provisionNewCaseDriveFolder, connectExistingDriveFolder, getServiceSubfolders } from '../../services/driveService';
import { CaseItem, PetitionCategory } from '../../types';
import { api } from '../../services/api';

interface NewCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCase: (newCase: CaseItem) => void;
  onOpenResumeBuilding?: (createdCase: CaseItem) => void;
}

interface ActiveStaff {
  id: string;
  name: string;
  role: string;
  email: string;
}

export const NewCaseModal: React.FC<NewCaseModalProps> = ({ 
  isOpen, 
  onClose, 
  onAddCase, 
  onOpenResumeBuilding 
}) => {
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [whatsAppNumber, setWhatsAppNumber] = useState('');
  const [petitionCategory, setPetitionCategory] = useState<PetitionCategory>('EB-2 NIW');
  const [fieldCategory, setFieldCategory] = useState('');
  const [proposedEndeavor, setProposedEndeavor] = useState('');
  const [assignedStaff, setAssignedStaff] = useState(''); // Initially blank
  const [dueDate, setDueDate] = useState(''); // Initially blank
  const [driveOption, setDriveOption] = useState<'create' | 'connect'>('create');
  const [existingDriveUrl, setExistingDriveUrl] = useState('');
  const [teamMembers, setTeamMembers] = useState<ActiveStaff[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch only active staff accounts registered by administrator (no clients, no inactive)
  useEffect(() => {
    if (!isOpen) return;
    const fetchTeam = async () => {
      try {
        const res = await api.get('/users');
        if (res.success && Array.isArray(res.data)) {
          const activeStaff = res.data.filter(
            (u: any) => u.role !== 'client' && u.status !== 'Inactive' && u.name && u.name.trim().length > 0
          );
          // Deduplicate by normalized name
          const seen = new Set<string>();
          const uniqueStaff: ActiveStaff[] = [];
          for (const u of activeStaff) {
            const trimmed = u.name.trim();
            if (!seen.has(trimmed.toLowerCase())) {
              seen.add(trimmed.toLowerCase());
              uniqueStaff.push({
                id: u.id,
                name: trimmed,
                role: u.role,
                email: u.email
              });
            }
          }
          setTeamMembers(uniqueStaff);
        }
      } catch (err) {
        console.warn('Failed to load registered staff in NewCaseModal:', err);
      }
    };
    fetchTeam();
  }, [isOpen]);

  // Reset form when opened
  useEffect(() => {
    if (isOpen) {
      setClientName('');
      setClientEmail('');
      setWhatsAppNumber('');
      setPetitionCategory('EB-2 NIW');
      setFieldCategory('');
      setProposedEndeavor('');
      setAssignedStaff('');
      setDueDate('');
      setDriveOption('create');
      setExistingDriveUrl('');
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const isEndeavorRelevant = petitionCategory === 'EB-2 NIW' || petitionCategory === 'EB-1A';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientEmail.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const emailVal = clientEmail.trim();
      const phoneVal = whatsAppNumber.trim() || '+1 (555) 012-3456';

      // 1. Create client profile
      const clientData = await api.post('/clients', {
        name: clientName.trim(),
        email: emailVal,
        phone: phoneVal,
        countryOfBirth: 'Not Specified',
        currentField: fieldCategory.trim() || (isEndeavorRelevant && proposedEndeavor.trim() ? proposedEndeavor.trim() : 'Not Specified'),
        highestDegree: "Master's",
        university: 'Not Specified'
      });

      if (!clientData.success) {
        alert(clientData.error || 'Failed to register client profile');
        setIsSubmitting(false);
        return;
      }

      // 2. Initialize case folder
      const endeavorField = (isEndeavorRelevant && proposedEndeavor.trim()) 
        ? proposedEndeavor.trim() 
        : (fieldCategory.trim() || 'Not Specified');

      const caseData = await api.post('/cases', {
        clientId: clientData.data.id,
        petitionCategory,
        fieldCategory: endeavorField,
        assignedWriter: assignedStaff.trim() || null,
        assignedReviewer: null,
        riskLevel: 'medium',
        targetFilingDate: dueDate.trim() || '',
        uscisServiceCenter: 'Nebraska (NSC)',
        premiumProcessing: false,
        status: 'In Progress',
        notes: (isEndeavorRelevant && proposedEndeavor.trim()) ? `Proposed Endeavor: ${proposedEndeavor.trim()}` : null
      });

      if (!caseData.success) {
        alert(caseData.error || 'Failed to initialize case');
        setIsSubmitting(false);
        return;
      }

      const caseId = caseData.data?.id;
      const caseNumber = caseData.data?.caseNumber;

      // Persist assigned staff and due date locally for immediate consistent parity across views
      if (caseId) {
        if (assignedStaff.trim()) {
          localStorage.setItem(`case_writer_${caseId}`, assignedStaff.trim());
          if (caseNumber) localStorage.setItem(`case_writer_${caseNumber}`, assignedStaff.trim());
        }
        if (dueDate.trim()) {
          localStorage.setItem(`case_due_date_${caseId}`, dueDate.trim());
          if (caseNumber) localStorage.setItem(`case_due_date_${caseNumber}`, dueDate.trim());
        }
        localStorage.setItem(`case_status_${caseId}`, 'In Progress');
      }

      // 3. Automatically setup Google Drive folder (Requirement 7)
      if (driveOption === 'create') {
        provisionNewCaseDriveFolder({
          id: caseId,
          caseNumber: caseNumber || 'NIW-2026-001',
          clientName: clientName.trim(),
          clientEmail: emailVal,
          petitionCategory,
          assignedWriter: assignedStaff.trim() || undefined
        });
      } else if (driveOption === 'connect' && existingDriveUrl.trim()) {
        connectExistingDriveFolder(
          { id: caseId, caseNumber: caseNumber || 'NIW-2026-001', clientName: clientName.trim(), clientEmail: emailVal },
          existingDriveUrl.trim()
        );
      }

      const createdCase: CaseItem = {
        ...caseData.data,
        clientName: clientName.trim(),
        clientEmail: emailVal,
        assignedWriter: assignedStaff.trim() || 'Unassigned',
        targetFilingDate: dueDate.trim() || '',
        status: 'In Progress',
        dhanasar: {
          prong1: {
            title: 'Substantial Merit & National Importance',
            endeavorSummary: proposedEndeavor.trim() || `Advancing ${fieldCategory.trim() || 'the domain'} with direct national impact across federal initiatives.`,
            usImpactAreas: ['National Strategy Directive', 'Executive Order Modernization'],
            nationalImportanceScore: 90
          },
          prong2: {
            title: 'Well Positioned to Advance the Endeavor',
            educationTrack: 'Advanced degree qualification & publication track record.',
            keyAchievements: ['Authored milestone peer-reviewed literature', 'Verified citation record'],
            citationPercentile: 'Top 5%',
            fundingSecured: '$500,000 Grants'
          },
          prong3: {
            title: 'On Balance Beneficial to Waive Job Offer & PERM',
            urgencyArguments: ['Rapid deployment required to support national competitive standing'],
            uniqueExpertise: 'Specialized technical expertise.'
          }
        },
        recommenders: [],
        documentsCount: 0,
        notes: (isEndeavorRelevant && proposedEndeavor.trim()) ? `Proposed Endeavor: ${proposedEndeavor.trim()}` : 'Initial client intake created.',
        lastUpdated: 'Just now'
      };

      onAddCase(createdCase);

      window.dispatchEvent(new CustomEvent('case_updated', {
        detail: {
          caseId: caseId || createdCase.id,
          caseNumber: caseNumber || createdCase.caseNumber,
          assignedWriter: assignedStaff.trim() || 'Unassigned',
          targetFilingDate: dueDate.trim() || '',
          status: 'In Progress'
        }
      }));

      onClose();

      if (petitionCategory === 'Resume Building' && onOpenResumeBuilding) {
        onOpenResumeBuilding(createdCase);
      }
    } catch (err: any) {
      alert(`Connection error: ${err.message || 'Unable to create case'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title="Add Case" 
      subtitle="Initialize a new client case file and pipeline"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Client Name & Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Client Name *</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Dr. Alexander Vance"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Email *</label>
            <input
              type="email"
              required
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="e.g. alexander.vance@tech-lab.org"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* WhatsApp Number with country code & Case Type / Service */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">WhatsApp Number with country code</label>
            <input
              type="tel"
              value={whatsAppNumber}
              onChange={(e) => setWhatsAppNumber(e.target.value)}
              placeholder="e.g. +1 555 012 3456"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Case Type / Service *</label>
            <select
              value={petitionCategory}
              onChange={(e) => setPetitionCategory(e.target.value as PetitionCategory)}
              className="w-full max-w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold text-blue-700 truncate focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="EB-2 NIW">EB-2 NIW</option>
              <option value="EB-1A">EB-1A</option>
              <option value="O-1">O-1</option>
              <option value="Profile Building">Profile Building</option>
              <option value="Resume Building">Resume Building</option>
            </select>
          </div>
        </div>

        {/* Field / Area of Expertise (Optional) */}
        <div>
          <label className="block text-slate-700 font-bold mb-1">
            Field / Area of Expertise <span className="text-slate-400 font-normal">(Optional)</span>
          </label>
          <input
            type="text"
            value={fieldCategory}
            onChange={(e) => setFieldCategory(e.target.value)}
            placeholder="e.g. Autonomous Satellite Navigation & Robotics"
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Proposed Endeavor (Shown only for relevant services: EB-2 NIW and EB-1A) */}
        {isEndeavorRelevant && (
          <div>
            <label className="block text-slate-700 font-bold mb-1">
              Proposed Endeavor <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={proposedEndeavor}
              onChange={(e) => setProposedEndeavor(e.target.value)}
              placeholder="e.g. Research and development of scalable orbital debris tracking models for national aerospace safety"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>
        )}

        {/* Single Assign Staff & Due Date (Both initially blank) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Assign Staff</label>
            <select
              value={assignedStaff}
              onChange={(e) => setAssignedStaff(e.target.value)}
              className="w-full max-w-full p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 font-medium truncate focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Unassigned</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name} ({m.role === 'writer' ? 'Writer' : m.role === 'reviewer' ? 'Senior Reviewer' : m.role === 'superadmin' ? 'Super Admin' : m.role === 'admin' ? 'Administrator' : m.role})
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Google Drive Case Setup (Requirement 7) */}
        <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5 text-blue-600" />
              Google Drive Case Setup
            </span>
            <span className="text-[10px] text-blue-700 font-semibold bg-blue-100 px-2 py-0.5 rounded-full">
              Babel Workspace
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <label className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
              driveOption === 'create' ? 'bg-white border-blue-500 shadow-xs ring-1 ring-blue-300' : 'bg-white/60 border-slate-200'
            }`}>
              <input
                type="radio"
                name="driveOption"
                checked={driveOption === 'create'}
                onChange={() => setDriveOption('create')}
                className="mt-0.5 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="font-bold text-slate-800 block">Create New Drive Folder</span>
                <span className="text-[11px] text-slate-500 leading-snug block">
                  Automatic setup in Babel Drive: <code className="text-blue-700 font-semibold">{clientName ? `${clientName} (Case ID)` : '[Client Name] ([Case ID])'}</code>
                </span>
              </div>
            </label>

            <label className={`flex items-start gap-2 p-2.5 rounded-lg border cursor-pointer transition-all ${
              driveOption === 'connect' ? 'bg-white border-blue-500 shadow-xs ring-1 ring-blue-300' : 'bg-white/60 border-slate-200'
            }`}>
              <input
                type="radio"
                name="driveOption"
                checked={driveOption === 'connect'}
                onChange={() => setDriveOption('connect')}
                className="mt-0.5 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="font-bold text-slate-800 block">Connect Existing Folder</span>
                <span className="text-[11px] text-slate-500 leading-snug block">
                  Link existing Drive folder without duplicating files.
                </span>
              </div>
            </label>
          </div>

          {driveOption === 'connect' && (
            <div className="pt-1">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Existing Google Drive Folder URL or Folder ID *
              </label>
              <input
                type="text"
                required={driveOption === 'connect'}
                value={existingDriveUrl}
                onChange={(e) => setExistingDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/1ABCxyz..."
                className="w-full p-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Subfolders & Permissions Preview */}
          <div className="pt-1 text-[11px] text-slate-600 border-t border-blue-100 flex flex-wrap items-center justify-between gap-1">
            <span>
              📁 Subfolders: <strong className="text-slate-700">{getServiceSubfolders(petitionCategory).length} template folders</strong>
            </span>
            <span>
              🔒 Permissions: Client (Viewer) • Staff (Editor)
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button 
            type="button" 
            onClick={onClose} 
            disabled={isSubmitting}
            className="w-full sm:w-auto px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full sm:w-auto px-5 py-2 rounded-lg bg-blue-600 text-white font-bold shadow-sm hover:bg-blue-700 cursor-pointer disabled:opacity-50 transition-colors"
          >
            {isSubmitting 
              ? 'Creating...' 
              : petitionCategory === 'Resume Building' 
                ? 'Continue to Resume Building Upload' 
                : 'Add Case'
            }
          </button>
        </div>
      </form>
    </Modal>
  );
};

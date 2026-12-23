import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { AlertCircle } from 'lucide-react';
import { CaseItem, Client, PetitionCategory } from '../../types';
import { api } from '../../services/api';

interface NewCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCase: (newCase: CaseItem) => void;
  onOpenResumeBuilding?: (createdCase: CaseItem) => void;
  existingClients?: Client[];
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
  onOpenResumeBuilding,
  existingClients = []
}) => {
  const [clientMode, setClientMode] = useState<'new' | 'existing'>('new');
  const [selectedExistingClientId, setSelectedExistingClientId] = useState('');
  const [clientsList, setClientsList] = useState<Client[]>(existingClients);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [whatsAppNumber, setWhatsAppNumber] = useState('');
  const [caseTitle, setCaseTitle] = useState('');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');
  const [petitionCategory, setPetitionCategory] = useState<PetitionCategory>('EB-2 NIW');
  const [fieldCategory, setFieldCategory] = useState('');
  const [proposedEndeavor, setProposedEndeavor] = useState('');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [teamMembers, setTeamMembers] = useState<ActiveStaff[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Fetch active real staff accounts & existing clients
  useEffect(() => {
    if (!isOpen) return;
    const fetchModalData = async () => {
      try {
        const [usersRes, clientsRes] = await Promise.all([
          api.get('/users'),
          api.get('/clients')
        ]);
        if (usersRes.success && Array.isArray(usersRes.data)) {
          const activeStaff = usersRes.data.filter(
            (u: any) =>
              u.id &&
              !String(u.id).startsWith('babel-staff-') &&
              u.role !== 'client' &&
              u.status !== 'Inactive' &&
              u.name &&
              u.name.trim().length > 0
          );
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
        if (clientsRes.success && Array.isArray(clientsRes.data)) {
          setClientsList(clientsRes.data);
        }
      } catch (err) {
        console.warn('Failed to load staff/clients in NewCaseModal:', err);
      }
    };
    fetchModalData();
  }, [isOpen]);

  // Reset form when opened
  useEffect(() => {
    if (isOpen) {
      setClientMode('new');
      setSelectedExistingClientId('');
      setClientName('');
      setClientEmail('');
      setWhatsAppNumber('');
      setCaseTitle('');
      setPriority('Medium');
      setPetitionCategory('EB-2 NIW');
      setFieldCategory('');
      setProposedEndeavor('');
      setAssignedStaff('');
      setDueDate('');
      setFormError(null);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const isEndeavorRelevant = petitionCategory === 'EB-2 NIW' || petitionCategory === 'EB-1A';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    let targetClientId = '';
    let resolvedClientName = clientName.trim();
    let resolvedClientEmail = clientEmail.trim();
    let createdNewClientId: string | null = null;

    if (clientMode === 'existing') {
      const found = clientsList.find(c => c.id === selectedExistingClientId);
      if (!found) {
        setFormError('Please select an existing client.');
        return;
      }
      targetClientId = found.id;
      resolvedClientName = found.name;
      resolvedClientEmail = found.email;
    } else {
      if (!resolvedClientName || !resolvedClientEmail) {
        setFormError('Client Name and Email are required.');
        return;
      }
      // Prevent accidental duplicate client creation if email already exists
      const duplicate = clientsList.find(
        c => (c.email || '').toLowerCase() === resolvedClientEmail.toLowerCase()
      );
      if (duplicate) {
        setFormError(`A client with email "${resolvedClientEmail}" already exists (${duplicate.name}). Switch to "Existing Client" to add a case for them.`);
        return;
      }
    }

    if (caseTitle.trim() && caseTitle.trim().length < 2) {
      setFormError('Case Title must be at least 2 characters long (or leave blank to auto-generate).');
      return;
    }
    if (fieldCategory.trim() && fieldCategory.trim().length < 2) {
      setFormError('Field / Area of Expertise must be at least 2 characters long (or leave blank).');
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Create client profile if in 'new' mode
      if (clientMode === 'new') {
        const phoneVal = whatsAppNumber.trim() || '0000000000';
        const clientData = await api.post('/clients', {
          name: resolvedClientName,
          email: resolvedClientEmail,
          phone: phoneVal,
          countryOfBirth: 'Not Specified',
          currentField: fieldCategory.trim() || (isEndeavorRelevant && proposedEndeavor.trim() ? proposedEndeavor.trim() : 'Not Specified'),
          highestDegree: "Master's",
          university: 'Not Specified'
        });

        if (!clientData.success || !clientData.data?.id) {
          setFormError(clientData.error || 'Failed to register client profile.');
          setIsSubmitting(false);
          return;
        }
        targetClientId = clientData.data.id;
        createdNewClientId = clientData.data.id;
      }

      // 2. Initialize case in backend with title, priority, status, assignedWriter, targetFilingDate
      const endeavorField = (isEndeavorRelevant && proposedEndeavor.trim())
        ? proposedEndeavor.trim()
        : (fieldCategory.trim() || 'Not Specified');

      const staffNotesText = (isEndeavorRelevant && proposedEndeavor.trim())
        ? `Proposed Endeavor: ${proposedEndeavor.trim()}`
        : '';

      const caseData = await api.post('/cases', {
        clientId: targetClientId,
        title: caseTitle.trim() || `${petitionCategory} - ${resolvedClientName}`,
        priority,
        status: 'In Progress',
        petitionCategory,
        fieldCategory: endeavorField,
        assignedWriter: assignedStaff.trim() || null,
        assignedReviewer: null,
        riskLevel: priority === 'Urgent' || priority === 'High' ? 'high' : priority === 'Low' ? 'low' : 'medium',
        targetFilingDate: dueDate.trim() || '',
        uscisServiceCenter: 'Nebraska (NSC)',
        premiumProcessing: false,
        notes: staffNotesText || null
      });

      if (!caseData.success || !caseData.data) {
        // Roll back newly created client to avoid orphan records
        if (createdNewClientId) {
          try { await api.delete(`/clients/${createdNewClientId}`); } catch {}
        }
        setFormError(caseData.error || 'Failed to initialize case.');
        setIsSubmitting(false);
        return;
      }

      const caseId = caseData.data.id;
      const caseNumber = caseData.data.caseNumber;

      const createdCase: CaseItem = {
        ...caseData.data,
        clientName: resolvedClientName,
        clientEmail: resolvedClientEmail,
        assignedWriter: assignedStaff.trim() || '',
        targetFilingDate: dueDate.trim() || '',
        status: caseData.data.status || 'In Progress',
        priority: caseData.data.priority || priority,
        title: caseData.data.title || caseTitle.trim() || `${petitionCategory} - ${resolvedClientName}`,
        recommenders: caseData.data.recommenders || [],
        documentsCount: caseData.data.documents?.length || 0,
        lastUpdated: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };

      onAddCase(createdCase);

      window.dispatchEvent(new CustomEvent('case_updated', {
        detail: {
          caseId: caseId || createdCase.id,
          caseNumber: caseNumber || createdCase.caseNumber,
          assignedWriter: assignedStaff.trim() || '',
          targetFilingDate: dueDate.trim() || '',
          status: createdCase.status
        }
      }));

      onClose();

      if (petitionCategory === 'Resume Building' && onOpenResumeBuilding) {
        onOpenResumeBuilding(createdCase);
      }
    } catch (err: any) {
      if (createdNewClientId) {
        try { await api.delete(`/clients/${createdNewClientId}`); } catch {}
      }
      setFormError(err.message || 'Unable to create case.');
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
        {formError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* New vs Existing Client Toggle */}
        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => { setClientMode('new'); setFormError(null); }}
            className={`flex-1 py-1.5 rounded-md font-bold text-xs transition-colors cursor-pointer ${
              clientMode === 'new' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Client
          </button>
          <button
            type="button"
            onClick={() => { setClientMode('existing'); setFormError(null); }}
            className={`flex-1 py-1.5 rounded-md font-bold text-xs transition-colors cursor-pointer ${
              clientMode === 'existing' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Existing Client ({clientsList.length})
          </button>
        </div>

        {clientMode === 'existing' ? (
          <div>
            <label className="block text-slate-700 font-bold mb-1">Select Existing Client *</label>
            <select
              required
              value={selectedExistingClientId}
              onChange={(e) => setSelectedExistingClientId(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Choose a client...</option>
              {clientsList.map((cl) => (
                <option key={cl.id} value={cl.id}>
                  {cl.name} ({cl.email})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <>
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

            {/* WhatsApp Number */}
            <div>
              <label className="block text-slate-700 font-bold mb-1">WhatsApp / Phone Number</label>
              <input
                type="tel"
                value={whatsAppNumber}
                onChange={(e) => setWhatsAppNumber(e.target.value)}
                placeholder="e.g. +1 555 012 3456"
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </>
        )}

        {/* Case Title & Priority */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Case Title</label>
            <input
              type="text"
              value={caseTitle}
              onChange={(e) => setCaseTitle(e.target.value)}
              placeholder="e.g. EB-2 NIW Petition - AI Infrastructure"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'Low' | 'Medium' | 'High' | 'Urgent')}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>
        </div>

        {/* Case Type / Service & Field */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <option value="Mexico TR Visa">Mexico TR Visa</option>
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">
              Field / Area of Expertise <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              value={fieldCategory}
              onChange={(e) => setFieldCategory(e.target.value)}
              placeholder="e.g. Autonomous Satellite Navigation"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Proposed Endeavor (Shown only for EB-2 NIW and EB-1A) */}
        {isEndeavorRelevant && (
          <div>
            <label className="block text-slate-700 font-bold mb-1">
              Proposed Endeavor <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={proposedEndeavor}
              onChange={(e) => setProposedEndeavor(e.target.value)}
              placeholder="e.g. Research and development of scalable orbital debris tracking models"
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>
        )}

        {/* Assign Staff & Due Date */}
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
                  {m.name} ({m.role})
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

import React, { useState, useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { CaseItem, CaseTask, StageId, UserRole } from '../../types';
import { WORKFLOW_STAGES } from '../../data/mockData';
import { api } from '../../services/api';

interface NewTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTask: (task: CaseTask) => void;
  cases?: CaseItem[];
}

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: string;
}

const getRoleTitle = (role: string): string => {
  switch (role) {
    case 'superadmin':
      return 'Super Administrator';
    case 'admin':
      return 'Administrator';
    case 'writer':
      return 'Petition Writer';
    case 'reviewer':
      return 'Senior Reviewer';
    default:
      return 'Staff';
  }
};

const getDefaultDueDate = () => new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

export const NewTaskModal: React.FC<NewTaskModalProps> = ({ isOpen, onClose, onAddTask, cases = [] }) => {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [title, setTitle] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState(cases[0]?.id || '');
  const [stageId, setStageId] = useState<StageId>(1);
  const [assignedToName, setAssignedToName] = useState('');
  const [assignedRole, setAssignedRole] = useState<UserRole>('writer');
  const [dueDate, setDueDate] = useState(getDefaultDueDate);
  const [priority, setPriority] = useState<CaseTask['priority']>('medium');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (cases.length > 0 && !selectedCaseId) {
      setSelectedCaseId(cases[0].id);
    }
  }, [cases, selectedCaseId]);

  // Dynamically load active non-client real team users from backend
  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setIsSubmitting(false);

    const fetchTeam = async () => {
      try {
        const res = await api.get('/users');
        if (res.success && Array.isArray(res.data)) {
          const activeStaff = res.data.filter(
            (u: any) =>
              u.id &&
              !String(u.id).startsWith('babel-staff-') &&
              u.status !== 'Inactive' &&
              u.role !== 'client' &&
              u.name &&
              u.name.trim().length > 0
          );
          setTeamMembers(activeStaff);
          if (activeStaff.length > 0) {
            const exists = activeStaff.some((u: any) => u.name === assignedToName);
            if (!exists) {
              setAssignedToName(activeStaff[0].name);
              setAssignedRole(activeStaff[0].role as UserRole);
            }
          }
        }
      } catch (err: any) {
        setFormError(err?.message || 'Could not load active team members from server.');
      }
    };
    fetchTeam();
  }, [isOpen]);

  const handleAssigneeChange = (name: string) => {
    setAssignedToName(name);
    const dbMember = teamMembers.find(m => m.name === name);
    if (dbMember) {
      setAssignedRole(dbMember.role);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (!title.trim()) {
      setFormError('Task title is required.');
      return;
    }
    const targetCaseId = selectedCaseId || cases[0]?.id;
    if (!targetCaseId) {
      setFormError('No target case available. Please create a case first.');
      return;
    }
    if (!assignedToName.trim()) {
      setFormError('Please select an active team member.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await api.post('/tasks', {
        caseId: targetCaseId,
        title: title.trim(),
        assignedRole,
        assignedToName: assignedToName.trim(),
        stageId,
        dueDate,
        priority
      });

      if (data.success && data.data) {
        onAddTask(data.data);
        setTitle('');
        setDueDate(getDefaultDueDate());
        onClose();
      } else {
        setFormError(data.error || 'Failed to create task.');
      }
    } catch (err: any) {
      setFormError(err.message || 'Connection error while creating task.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Editorial Workflow Task" subtitle="Assign task to petition writers, reviewers, or administrators">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {formError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {cases.length > 0 && (
          <div>
            <label className="block text-slate-700 font-bold mb-1">Target Case File</label>
            <select
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium truncate"
            >
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseNumber || c.id} — {c.clientName} ({c.petitionCategory})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-slate-700 font-bold mb-1">Task Title / Description *</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Finalize Dhanasar Prong 1 Executive Memorandum"
            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Workflow Lifecycle Stage</label>
            <select
              value={stageId}
              onChange={(e) => setStageId(Number(e.target.value) as StageId)}
              className="w-full max-w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate"
            >
              {WORKFLOW_STAGES.map(s => (
                <option key={s.id} value={s.id}>
                  Stage {s.id}: {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Priority Level</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full max-w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
              <option value="urgent">⚡ Urgent / Deadline Impending</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-slate-700 font-bold">Assigned Team Member *</label>
              {teamMembers.length > 0 && (
                <span className="text-[10px] text-blue-600 font-medium">
                  {teamMembers.length} active
                </span>
              )}
            </div>
            <select
              required
              value={assignedToName}
              onChange={(e) => handleAssigneeChange(e.target.value)}
              className="w-full max-w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate font-medium"
            >
              {teamMembers.length === 0 ? (
                <option value="">No active team members loaded</option>
              ) : (
                teamMembers.map((member) => (
                  <option key={member.id} value={member.name}>
                    {member.name} ({getRoleTitle(member.role)})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Due Date</label>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isSubmitting} className="w-full sm:w-auto px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer disabled:opacity-50">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting || teamMembers.length === 0} className="w-full sm:w-auto px-5 py-2 rounded-lg bg-blue-600 text-white font-bold shadow-sm hover:bg-blue-700 cursor-pointer disabled:opacity-50">
            {isSubmitting ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

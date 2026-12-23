import React, { useState, useEffect } from 'react';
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

const DEFAULT_STAFF: Array<{ name: string; role: UserRole; label: string }> = [
  { name: 'Sarah Jenkins', role: 'writer', label: 'Sarah Jenkins (Petition Writer)' },
  { name: 'David Miller, Esq.', role: 'reviewer', label: 'David Miller, Esq. (Senior Reviewer)' },
  { name: 'Marcus Vance', role: 'writer', label: 'Marcus Vance (Editorial Researcher)' },
  { name: 'Intake Desk', role: 'admin', label: 'Intake Desk (Staff)' },
];

export const NewTaskModal: React.FC<NewTaskModalProps> = ({ isOpen, onClose, onAddTask, cases = [] }) => {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [title, setTitle] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState(cases[0]?.id || '');
  const [stageId, setStageId] = useState<StageId>(1);
  const [assignedToName, setAssignedToName] = useState('Sarah Jenkins');
  const [assignedRole, setAssignedRole] = useState<UserRole>('writer');
  const [dueDate, setDueDate] = useState('2026-12-31');
  const [priority, setPriority] = useState<CaseTask['priority']>('medium');

  useEffect(() => {
    if (cases.length > 0 && !selectedCaseId) {
      setSelectedCaseId(cases[0].id);
    }
  }, [cases, selectedCaseId]);

  // Dynamically load active users (admins, writers, reviewers) from backend so created accounts appear immediately
  useEffect(() => {
    if (!isOpen) return;
    const fetchTeam = async () => {
      try {
        const res = await api.get('/users');
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          const activeUsers = res.data.filter((u: any) => u.status !== 'Inactive');
          setTeamMembers(activeUsers);
          if (activeUsers.length > 0) {
            const exists = activeUsers.some((u: any) => u.name === assignedToName);
            if (!exists) {
              setAssignedToName(activeUsers[0].name);
              setAssignedRole(activeUsers[0].role as UserRole);
            }
          }
        }
      } catch (err) {
        console.warn('Could not fetch user team roster, using fallback:', err);
      }
    };
    fetchTeam();
  }, [isOpen]);

  const handleAssigneeChange = (name: string) => {
    setAssignedToName(name);
    const dbMember = teamMembers.find(m => m.name === name);
    if (dbMember) {
      setAssignedRole(dbMember.role);
    } else {
      const defaultMember = DEFAULT_STAFF.find(m => m.name === name);
      if (defaultMember) {
        setAssignedRole(defaultMember.role);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const data = await api.post('/tasks', {
        caseId: selectedCaseId || (cases[0]?.id || 'default'),
        title: title.trim(),
        assignedRole,
        assignedToName,
        stageId,
        dueDate,
        priority
      });

      if (data.success) {
        onAddTask(data.data);
        setTitle('');
        onClose();
      } else {
        alert('Failed to create task: ' + (data.error || 'Unknown error'));
      }
    } catch (err: any) {
      alert(`Connection error: ${err.message}`);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Editorial Workflow Task" subtitle="Assign task to petition writers, editorial researchers, or administrators">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {cases.length > 1 && (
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
              <label className="block text-slate-700 font-bold">Assigned Babel Global Team</label>
              {teamMembers.length > 0 && (
                <span className="text-[10px] text-blue-600 font-medium">
                  {teamMembers.length} active member{teamMembers.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <select
              value={assignedToName}
              onChange={(e) => handleAssigneeChange(e.target.value)}
              className="w-full max-w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 truncate font-medium"
            >
              {teamMembers.length > 0 && (
                <optgroup label="Created Team & Administrators">
                  {teamMembers.map((member) => (
                    <option key={member.id} value={member.name}>
                      {member.name} ({getRoleTitle(member.role)})
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Default Editorial Roster">
                {DEFAULT_STAFF.filter(d => !teamMembers.some(m => m.name.toLowerCase() === d.name.toLowerCase())).map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="min-w-0">
            <label className="block text-slate-700 font-bold mb-1">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2">
          <button type="button" onClick={onClose} className="w-full sm:w-auto px-4 py-2 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="w-full sm:w-auto px-5 py-2 rounded-lg bg-blue-600 text-white font-bold shadow-sm hover:bg-blue-700 cursor-pointer">
            Create Task
          </button>
        </div>
      </form>
    </Modal>
  );
};

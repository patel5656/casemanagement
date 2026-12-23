import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Search, 
  Plus, 
  Mail, 
  UserCheck, 
  UserX, 
  Edit3, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  RefreshCw,
  User,
  Key,
  Users,
  Briefcase,
  Eye,
  CheckSquare,
  Calendar,
  ChevronRight,
  Clock,
  Sparkles
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../common/Badge';
import { UserRole } from '../../types';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  status: 'Active' | 'Inactive';
  createdAt?: string;
}

interface AdminManagementViewProps {
  userRole?: UserRole;
  currentUser?: { id: string; name: string; email: string; role: UserRole } | null;
}

export const AdminManagementView: React.FC<AdminManagementViewProps> = ({
  userRole = 'admin',
  currentUser = null
}) => {
  const isSuperAdmin = userRole === 'superadmin';
  const canManageTarget = (target: AdminUser) => isSuperAdmin || target.role !== 'superadmin';

  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [allCases, setAllCases] = useState<any[]>([]);
  const [allTasks, setAllTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  
  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [selectedAdmin, setSelectedAdmin] = useState<AdminUser | null>(null);
  const [profileUser, setProfileUser] = useState<AdminUser | null>(null);
  const [selectedCaseToAssign, setSelectedCaseToAssign] = useState<string>('');
  const [assignSuccessMsg, setAssignSuccessMsg] = useState<string>('');

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'admin',
    status: 'Active' as 'Active' | 'Inactive'
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const fetchAdmins = async () => {
    setLoading(true);
    setFetchError(null);
    setActionError(null);
    try {
      const [usersRes, casesRes, tasksRes] = await Promise.allSettled([
        api.get('/users'),
        api.get('/cases'),
        api.get('/tasks')
      ]);

      if (usersRes.status === 'fulfilled' && usersRes.value?.success && Array.isArray(usersRes.value.data)) {
        // Exclude synthetic non-DB fallback staff entries (e.g. babel-staff-*)
        const realUsers = usersRes.value.data.filter(
          (u: AdminUser) => u.id && !String(u.id).startsWith('babel-staff-')
        );
        setAdmins(realUsers);
      } else {
        setAdmins([]);
        const reason = usersRes.status === 'rejected'
          ? usersRes.reason?.message
          : usersRes.value?.error;
        setFetchError(reason || 'Failed to load team accounts from server.');
      }

      if (casesRes.status === 'fulfilled' && casesRes.value?.success && Array.isArray(casesRes.value.data)) {
        setAllCases(
          casesRes.value.data.map((c: any) => ({
            ...c,
            clientName: c.client?.name || c.clientName || 'Unknown Client'
          }))
        );
      }

      if (tasksRes.status === 'fulfilled' && tasksRes.value?.success && Array.isArray(tasksRes.value.data)) {
        setAllTasks(tasksRes.value.data);
      }
    } catch (err: any) {
      setFetchError(err.message || 'Failed to load team directory.');
      setAdmins([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const resetForm = () => {
    setFormData({ name: '', email: '', password: '', role: 'admin', status: 'Active' });
    setFormError(null);
    setFormSuccess(null);
  };

  const handleOpenCreateModal = () => {
    resetForm();
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (admin: AdminUser) => {
    if (!canManageTarget(admin)) {
      setActionError('Only Super Administrators can edit Super Administrator accounts.');
      return;
    }
    setSelectedAdmin(admin);
    setFormData({
      name: admin.name,
      email: admin.email,
      password: '',
      role: admin.role || 'admin',
      status: admin.status
    });
    setFormError(null);
    setFormSuccess(null);
    setIsEditModalOpen(true);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setFormError('Please fill out all required fields.');
      return;
    }

    if (formData.password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    if (!isSuperAdmin && formData.role === 'superadmin') {
      setFormError('Only Super Administrators can create Super Administrator accounts.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post('/users', formData);
      if (res.success && res.data) {
        setAdmins(prev => [res.data, ...prev]);
        setFormSuccess('Account created successfully!');
        setTimeout(() => {
          setIsCreateModalOpen(false);
          resetForm();
        }, 1000);
      } else {
        setFormError(res.error || 'Failed to create account.');
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to connect to server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmin) return;
    setFormError(null);
    setFormSuccess(null);

    if (!canManageTarget(selectedAdmin)) {
      setFormError('Only Super Administrators can modify Super Administrator accounts.');
      return;
    }

    if (!isSuperAdmin && formData.role === 'superadmin') {
      setFormError('Only Super Administrators can assign the Super Administrator role.');
      return;
    }

    if (formData.password.trim() && formData.password.trim().length < 6) {
      setFormError('New password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const isEditingSelf = Boolean(currentUser?.id && selectedAdmin.id === currentUser.id);
      const payload: any = {
        name: formData.name.trim(),
        email: formData.email.trim()
      };
      if (!isEditingSelf) {
        payload.role = formData.role;
        payload.status = formData.status;
      }
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }

      const res = await api.put(`/users/${selectedAdmin.id}`, payload);
      if (res.success && res.data) {
        setAdmins(prev => prev.map(a => a.id === selectedAdmin.id ? res.data : a));
        if (profileUser && profileUser.id === selectedAdmin.id) {
          setProfileUser(res.data);
        }
        setFormSuccess('Account updated successfully!');
        setTimeout(() => {
          setIsEditModalOpen(false);
          resetForm();
        }, 1000);
      } else {
        setFormError(res.error || 'Failed to update account.');
      }
    } catch (err: any) {
      setFormError(err.message || 'Failed to connect to server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (admin: AdminUser) => {
    setActionError(null);
    if (!canManageTarget(admin)) {
      setActionError('Only Super Administrators can change Super Administrator account status.');
      return;
    }
    if (currentUser?.id && admin.id === currentUser.id) {
      setActionError('You cannot deactivate your own active account.');
      return;
    }
    if (admin.status === 'Active' && !window.confirm(`Deactivate ${admin.name} (${admin.email})?`)) {
      return;
    }
    try {
      const res = await api.patch(`/users/${admin.id}/status`, {});
      if (res.success && res.data) {
        setAdmins(prev => prev.map(a => a.id === admin.id ? res.data : a));
        if (profileUser && profileUser.id === admin.id) {
          setProfileUser(res.data);
        }
      } else {
        setActionError(res.error || 'Failed to update account status.');
      }
    } catch (err: any) {
      setActionError(err.message || 'Failed to update account status.');
    }
  };

  // Assign an existing case to the selected writer or reviewer
  const handleAssignCaseToWriter = async () => {
    if (!profileUser || !selectedCaseToAssign) return;
    setActionError(null);
    try {
      const payload = profileUser.role === 'reviewer'
        ? { assignedReviewer: profileUser.name }
        : { assignedWriter: profileUser.name };
      const res = await api.patch(`/cases/${selectedCaseToAssign}`, payload);
      if (res.success) {
        setAllCases(prev => prev.map(c => c.id === selectedCaseToAssign ? { ...c, ...payload } : c));
        window.dispatchEvent(new CustomEvent('case_updated', {
          detail: { caseId: selectedCaseToAssign, ...payload }
        }));
        setAssignSuccessMsg(`Case successfully assigned to ${profileUser.name}!`);
        setSelectedCaseToAssign('');
        setTimeout(() => setAssignSuccessMsg(''), 3000);
      } else {
        setActionError(res.error || 'Failed to assign case.');
      }
    } catch (err: any) {
      setActionError(err.message || 'Error assigning case.');
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'superadmin':
        return <span className="text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded text-[11px] border border-amber-200">Super Administrator</span>;
      case 'admin':
        return <span className="text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded text-[11px] border border-blue-200">Case Administrator</span>;
      case 'writer':
        return <span className="text-purple-700 font-semibold bg-purple-50 px-2 py-0.5 rounded text-[11px] border border-purple-200">Petition Writer / Drafter</span>;
      case 'reviewer':
        return <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200">Senior Legal Reviewer</span>;
      default:
        return <span className="text-slate-700 font-semibold bg-slate-100 px-2 py-0.5 rounded text-[11px] border border-slate-200">{role}</span>;
    }
  };

  const filteredAdmins = admins.filter(a => {
    const matchesSearch = 
      a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.role && a.role.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || a.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesRole = roleFilter === 'all' || a.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });

  const totalUsers = admins.length;
  const activeAdmins = admins.filter(a => a.status === 'Active').length;
  const totalWriters = admins.filter(a => a.role === 'writer').length;
  const totalCaseAdmins = admins.filter(a => a.role === 'admin' || a.role === 'superadmin').length;

  // Compute workload for profile user
  const profileWriterCases = profileUser ? allCases.filter(c => {
    const writer = (c.assignedWriter || '').toLowerCase();
    const myName = profileUser.name.toLowerCase();
    return writer.includes(myName) || (profileUser.role === 'reviewer' && (c.assignedReviewer || '').toLowerCase().includes(myName));
  }) : [];

  const profileWriterTasks = profileUser ? allTasks.filter(t => {
    const assigned = (t.assignedToName || '').toLowerCase();
    const myName = profileUser.name.toLowerCase();
    return assigned.includes(myName);
  }) : [];

  return (
    <div className="space-y-4 sm:space-y-6 pb-12">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center border border-blue-200 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">Team & Writers Management</h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Create and manage Administrators, Petition Writers, and Senior Reviewers. View profiles and assign cases.
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-xs hover:bg-blue-700 transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Staff / Writer</span>
        </button>
      </div>

      {/* Error Banners */}
      {(fetchError || actionError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fetchError || actionError}</span>
          </div>
          {fetchError && (
            <button onClick={fetchAdmins} className="px-2.5 py-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold cursor-pointer">
              Retry
            </button>
          )}
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Total Team Accounts</span>
            <p className="text-xl sm:text-2xl font-black text-slate-800 mt-1">{totalUsers}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Administrators</span>
            <p className="text-xl sm:text-2xl font-black text-blue-600 mt-1">{totalCaseAdmins}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Petition Writers</span>
            <p className="text-xl sm:text-2xl font-black text-purple-600 mt-1">{totalWriters}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <Briefcase className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500">Active Accounts</span>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">{activeAdmins}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, email, or role..."
            className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium shrink-0">Role:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
            >
              <option value="all">All Roles</option>
              <option value="admin">Administrators</option>
              <option value="writer">Petition Writers</option>
              <option value="reviewer">Senior Reviewers</option>
              <option value="superadmin">Super Administrators</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium shrink-0">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          <button
            onClick={fetchAdmins}
            title="Refresh User Directory"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Staff & Admin Directory List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-sm">Staff & Writer Directory</h3>
          <span className="text-xs text-slate-400 font-medium">{filteredAdmins.length} Records</span>
        </div>

        {filteredAdmins.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No team accounts match your search or filter criteria.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredAdmins.map((admin) => {
              const writerCaseCount = allCases.filter(c => (c.assignedWriter || '').toLowerCase().includes(admin.name.toLowerCase())).length;
              return (
                <div key={admin.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors">
                  <div 
                    onClick={() => setProfileUser(admin)}
                    className="flex items-center gap-3.5 min-w-0 cursor-pointer group"
                  >
                    <div className="w-11 h-11 rounded-full bg-slate-900 group-hover:bg-blue-600 text-white font-bold text-sm flex items-center justify-center shadow-xs border border-slate-700 shrink-0 transition-colors">
                      {admin.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors text-sm truncate">{admin.name}</h4>
                        {getRoleBadge(admin.role)}
                        <StatusBadge status={admin.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {admin.email}
                        </span>
                        {admin.role === 'writer' && (
                          <>
                            <span>•</span>
                            <span className="text-purple-700 font-medium bg-purple-50 px-2 py-0.5 rounded text-[11px] border border-purple-100">
                              {writerCaseCount} {writerCaseCount === 1 ? 'Case' : 'Cases'} Assigned
                            </span>
                          </>
                        )}
                        {admin.createdAt && (
                          <>
                            <span>•</span>
                            <span className="text-[11px] text-slate-400">
                              Created {new Date(admin.createdAt).toLocaleDateString()}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <button
                      onClick={() => setProfileUser(admin)}
                      className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="View complete profile, assigned cases and workflow tasks"
                    >
                      <Eye className="w-3.5 h-3.5 text-blue-600" />
                      <span>View Profile</span>
                    </button>

                    {canManageTarget(admin) && (
                      <>
                        <button
                          onClick={() => handleOpenEditModal(admin)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                          <span>Edit</span>
                        </button>

                        {!(currentUser?.id && admin.id === currentUser.id) && (
                          <button
                            onClick={() => handleToggleStatus(admin)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                              admin.status === 'Active'
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {admin.status === 'Active' ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* WRITER / TEAM MEMBER PROFILE MODAL */}
      {profileUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white font-black text-xl flex items-center justify-center shadow-md">
                  {profileUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-bold text-slate-900">{profileUser.name}</h2>
                    {getRoleBadge(profileUser.role)}
                    <StatusBadge status={profileUser.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span>{profileUser.email}</span>
                    <span>•</span>
                    <span>Member ID: {profileUser.id.substring(0, 8)}...</span>
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setProfileUser(null)} 
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Workload Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-purple-50/70 p-3.5 rounded-xl border border-purple-100">
                <span className="text-[10px] uppercase font-bold text-purple-700 block mb-0.5">Assigned Cases</span>
                <p className="text-2xl font-black text-purple-900">{profileWriterCases.length}</p>
                <span className="text-[10px] text-purple-600">Active drafting pipeline</span>
              </div>

              <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-100">
                <span className="text-[10px] uppercase font-bold text-blue-700 block mb-0.5">Assigned Tasks</span>
                <p className="text-2xl font-black text-blue-900">{profileWriterTasks.length}</p>
                <span className="text-[10px] text-blue-600">
                  {profileWriterTasks.filter(t => !t.completed).length} pending execution
                </span>
              </div>

              <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-100">
                <span className="text-[10px] uppercase font-bold text-emerald-700 block mb-0.5">Account Status</span>
                <p className="text-base font-bold text-emerald-900 mt-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{profileUser.status}</span>
                </p>
                <span className="text-[10px] text-emerald-600">Authorized for case drafting</span>
              </div>
            </div>

            {/* Assigned Cases & Clients Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-purple-600" />
                  <h3 className="font-bold text-slate-900 text-sm">Assigned Cases & Clients</h3>
                </div>
                <span className="text-xs text-slate-400 font-medium">{profileWriterCases.length} assigned</span>
              </div>

              {profileWriterCases.length === 0 ? (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-2">
                  <p className="text-xs text-slate-500">No cases are currently assigned to this {profileUser.role === 'writer' ? 'writer' : 'team member'}.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {profileWriterCases.map((c) => (
                    <div key={c.id} className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between text-xs transition-colors">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 truncate">{c.clientName || 'Client'}</span>
                          <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">{c.caseNumber}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {c.petitionCategory} • Stage {c.currentStage} • Target: {c.targetFilingDate || '2026-12-31'}
                        </p>
                      </div>
                      <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100 shrink-0">
                        Stage {c.currentStage}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Assign Case Dropdown (Writers & Reviewers only) */}
              {(profileUser.role === 'writer' || profileUser.role === 'reviewer') && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                  <span className="text-xs font-bold text-slate-700 block">
                    ➕ Assign a Case to this {profileUser.role === 'reviewer' ? 'Reviewer' : 'Writer'}
                  </span>
                  {assignSuccessMsg && (
                    <div className="p-2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{assignSuccessMsg}</span>
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <select
                      value={selectedCaseToAssign}
                      onChange={(e) => setSelectedCaseToAssign(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:ring-2 focus:ring-blue-500 font-medium"
                    >
                      <option value="">Select a case to assign...</option>
                      {allCases.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.caseNumber} — {c.clientName} ({c.petitionCategory}) [Currently {profileUser.role === 'reviewer' ? 'Reviewer' : 'Writer'}: {(profileUser.role === 'reviewer' ? c.assignedReviewer : c.assignedWriter) || 'Unassigned'}]
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedCaseToAssign}
                      onClick={handleAssignCaseToWriter}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-lg cursor-pointer disabled:opacity-40 shrink-0 transition-colors"
                    >
                      Assign Case
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Assigned Workflow Tasks Section */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-slate-900 text-sm">Assigned Workflow Tasks</h3>
                </div>
                <span className="text-xs text-slate-400 font-medium">{profileWriterTasks.length} tasks</span>
              </div>

              {profileWriterTasks.length === 0 ? (
                <p className="text-xs text-slate-400 bg-slate-50 p-3 rounded-xl border border-slate-200 text-center">
                  No editorial tasks assigned directly to this member.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {profileWriterTasks.slice(0, 5).map((t) => (
                    <div key={t.id} className="p-3 bg-white hover:bg-slate-50 flex items-center justify-between text-xs transition-colors">
                      <div className="space-y-0.5 min-w-0 pr-2">
                        <p className="font-bold text-slate-800 truncate">{t.title}</p>
                        <p className="text-[11px] text-slate-500">Stage {t.stageId} • Due: {t.dueDate}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                        t.completed ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {t.completed ? 'Completed' : (t.priority || 'Medium')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
              {canManageTarget(profileUser) ? (
                <button
                  onClick={() => {
                    const toEdit = profileUser;
                    setProfileUser(null);
                    handleOpenEditModal(toEdit);
                  }}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-lg cursor-pointer flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Edit Account</span>
                </button>
              ) : <div />}

              <button
                onClick={() => setProfileUser(null)}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg shadow-xs cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create User / Staff Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-base">Create New Team Account</h3>
              </div>
              <button 
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-2 border border-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs flex items-center gap-2 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleCreateAdmin} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Sarah Connor"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="staff.member@babelglobal.com"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password *</label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Role *</label>
                <select
                  value={formData.role}
                  onChange={e => setFormData({ ...formData, role: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                >
                  <option value="admin">Administrator / Case Manager (admin)</option>
                  <option value="writer">Petition Drafter / Writer (writer)</option>
                  <option value="reviewer">Senior Legal Reviewer (reviewer)</option>
                  {isSuperAdmin && <option value="superadmin">Super Administrator (superadmin)</option>}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Admins and writers will appear in task assignments and case drafting workflows.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Initial Status</label>
                <select
                  value={formData.status}
                  onChange={e => setFormData({ ...formData, status: e.target.value as 'Active' | 'Inactive' })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Active">Active (Can log in & receive cases immediately)</option>
                  <option value="Inactive">Inactive (Deactivated)</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {isEditModalOpen && selectedAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Edit3 className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-base">Edit Account Details</h3>
              </div>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-2 border border-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div className="p-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs flex items-center gap-2 border border-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <form onSubmit={handleUpdateAdmin} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Role</label>
                <select
                  value={formData.role}
                  disabled={Boolean(currentUser?.id && selectedAdmin.id === currentUser.id)}
                  onChange={e => setFormData({ ...formData, role: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="admin">Administrator / Case Manager (admin)</option>
                  <option value="writer">Petition Drafter / Writer (writer)</option>
                  <option value="reviewer">Senior Legal Reviewer (reviewer)</option>
                  {isSuperAdmin && <option value="superadmin">Super Administrator (superadmin)</option>}
                </select>
                {currentUser?.id && selectedAdmin.id === currentUser.id && (
                  <p className="text-[11px] text-slate-500 mt-1">You cannot change your own role.</p>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password (Leave blank to keep existing)</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  placeholder="Enter new password if updating"
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Status</label>
                <select
                  value={formData.status}
                  disabled={Boolean(currentUser?.id && selectedAdmin.id === currentUser.id)}
                  onChange={e => setFormData({ ...formData, status: e.target.value as 'Active' | 'Inactive' })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive (Deactivated)</option>
                </select>
                {currentUser?.id && selectedAdmin.id === currentUser.id && (
                  <p className="text-[11px] text-slate-500 mt-1">You cannot deactivate your own active account.</p>
                )}
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

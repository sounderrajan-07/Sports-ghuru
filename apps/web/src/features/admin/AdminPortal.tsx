import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import {
  Shield,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Building,
  Users,
  DollarSign,
  Calendar,
  Search,
  ExternalLink,
} from 'lucide-react';

export const AdminPortal: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'verification' | 'users' | 'stats'>('verification');
  const [stats, setStats] = useState<any | null>(null);
  const [pendingAcademies, setPendingAcademies] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Reject / Changes Modal
  const [modalAcademy, setModalAcademy] = useState<any | null>(null);
  const [modalAction, setModalAction] = useState<'reject' | 'changes'>('reject');
  const [feedbackReason, setFeedbackReason] = useState<string>('');

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated || (user?.role !== 'SUPER_ADMIN' && user?.role !== 'SPORTS_ADMIN')) {
        navigate('/login');
      }
    }
  }, [isLoading, isAuthenticated, user, navigate]);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [statsRes, pendingRes, usersRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/academies/pending'),
        api.get('/admin/users'),
      ]);

      if (statsRes.data.success) setStats(statsRes.data.data);
      if (pendingRes.data.success) setPendingAcademies(pendingRes.data.data || []);
      if (usersRes.data.success) setUsersList(usersRes.data.data || []);
    } catch (err) {
      console.error('Failed to load admin data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && (user?.role === 'SUPER_ADMIN' || user?.role === 'SPORTS_ADMIN')) {
      loadAdminData();
    }
  }, [isAuthenticated, user]);

  const handleApprove = async (academyId: string) => {
    try {
      await api.post(`/admin/academies/${academyId}/verify`);
      await loadAdminData();
    } catch (err) {
      console.error('Approve error', err);
    }
  };

  const handleRejectOrChanges = async () => {
    if (!modalAcademy || !feedbackReason.trim()) return;

    try {
      if (modalAction === 'reject') {
        await api.post(`/admin/academies/${modalAcademy.id}/reject`, { reason: feedbackReason });
      } else {
        await api.post(`/admin/academies/${modalAcademy.id}/request-changes`, { instructions: feedbackReason });
      }

      setModalAcademy(null);
      setFeedbackReason('');
      await loadAdminData();
    } catch (err) {
      console.error('Admin action error', err);
    }
  };

  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await api.patch(`/admin/users/${userId}/status`, { status: newStatus });
      await loadAdminData();
    } catch (err) {
      console.error('Toggle status error', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      {/* Top Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-white">Sports Ghuru Master Console</h1>
                <Badge variant="warning">ADMIN PRIVILEGES</Badge>
              </div>
              <p className="text-xs text-slate-400">Moderation, Academy Verification & Platform Audit</p>
            </div>
          </div>

          <div className="text-right text-xs text-slate-400">
            Logged in as <strong className="text-white">{user?.fullName}</strong>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI Summary Cards */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-slate-400">Total Users</span>
              <p className="text-2xl font-black text-white mt-1">{stats.totalUsers}</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-slate-400">Academies Total</span>
              <p className="text-2xl font-black text-white mt-1">{stats.totalAcademies}</p>
            </div>

            <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-emerald-400">Approved Live</span>
              <p className="text-2xl font-black text-emerald-400 mt-1">{stats.approvedAcademies}</p>
            </div>

            <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-amber-400">Pending Review</span>
              <p className="text-2xl font-black text-amber-400 mt-1">{stats.pendingAcademies}</p>
            </div>

            <div className="bg-slate-900 border border-blue-500/30 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-blue-400">Platform MRR</span>
              <p className="text-2xl font-black text-blue-400 mt-1">₹{stats.mrr?.toLocaleString()}</p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-bold uppercase text-slate-400">Conversion Rate</span>
              <p className="text-2xl font-black text-white mt-1">{stats.trialConversionRate}%</p>
            </div>
          </div>
        )}

        {/* Tab Controls */}
        <div className="flex gap-2 mb-6 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab('verification')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'verification'
                ? 'bg-amber-600 text-white shadow-lg'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Verification Queue ({pendingAcademies.length})
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'users'
                ? 'bg-amber-600 text-white shadow-lg'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            Registered Users ({usersList.length})
          </button>
        </div>

        {/* TAB 1: VERIFICATION QUEUE */}
        {activeTab === 'verification' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-6 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white">Academy Compliance & Verification Queue</h3>
              <p className="text-xs text-slate-400 mt-1">
                Inspect applicant business information, verify physical Chennai addresses, and approve or request revisions.
              </p>
            </div>

            {pendingAcademies.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                All pending academy submissions have been verified and processed!
              </div>
            ) : (
              <div className="divide-y divide-slate-800">
                {pendingAcademies.map((ac) => (
                  <div key={ac.id} className="p-6 hover:bg-slate-850 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-white">{ac.name}</h4>
                        <Badge variant={ac.verificationStatus === 'CHANGES_REQUIRED' ? 'warning' : 'info'}>
                          {ac.verificationStatus}
                        </Badge>
                        {ac.sports?.map((s: string) => (
                          <span key={s} className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] text-blue-400 font-semibold border border-slate-700">
                            {s}
                          </span>
                        ))}
                      </div>

                      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">{ac.description}</p>

                      <div className="flex flex-wrap gap-4 text-xs text-slate-400 pt-1">
                        <span>Owner: <strong className="text-slate-300">{ac.owner?.fullName}</strong> ({ac.primaryPhone})</span>
                        <span>Branches: <strong className="text-slate-300">{ac.locations?.map((l: any) => l.locality).join(', ')}</strong></span>
                      </div>

                      {ac.rejectionReason && (
                        <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400 text-xs">
                          <strong>Active Remarks:</strong> {ac.rejectionReason}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleApprove(ac.id)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-colors shadow-sm"
                      >
                        Approve & Publish
                      </button>

                      <button
                        onClick={() => {
                          setModalAcademy(ac);
                          setModalAction('changes');
                          setFeedbackReason('');
                        }}
                        className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-400 font-semibold text-xs rounded-xl border border-slate-700 transition-colors"
                      >
                        Request Changes
                      </button>

                      <button
                        onClick={() => {
                          setModalAcademy(ac);
                          setModalAction('reject');
                          setFeedbackReason('');
                        }}
                        className="px-3.5 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 font-semibold text-xs rounded-xl border border-red-500/30 transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: USER DIRECTORY */}
        {activeTab === 'users' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-6 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white">Registered User Directory</h3>
              <p className="text-xs text-slate-400 mt-1">Manage accounts and role permissions across Sports Ghuru.</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-800">
                  <tr>
                    <th className="px-6 py-4">Full Name</th>
                    <th className="px-6 py-4">Role</th>
                    <th className="px-6 py-4">Email / Phone</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4 font-bold text-white text-sm">{u.fullName}</td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-400 font-bold border border-blue-500/20 text-[11px]">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="block text-slate-300">{u.email}</span>
                        <span className="text-slate-500">{u.phone}</span>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>
                          {u.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleToggleUserStatus(u.id, u.status)}
                          className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors ${
                            u.status === 'ACTIVE'
                              ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* FEEDBACK MODAL */}
      <Modal
        isOpen={!!modalAcademy}
        onClose={() => setModalAcademy(null)}
        title={modalAction === 'reject' ? 'Reject Academy Registration' : 'Request Corrections from Owner'}
        subtitle={`Academy: ${modalAcademy?.name}`}
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              {modalAction === 'reject' ? 'Mandatory Rejection Reason' : 'Correction Instructions'}
            </label>
            <textarea
              rows={4}
              required
              placeholder={
                modalAction === 'reject'
                  ? 'State specific reasons for rejection (e.g. unverified business registration, safety violation)...'
                  : 'Specify which fields need correction (e.g. update branch building clearance certificate)...'
              }
              value={feedbackReason}
              onChange={(e) => setFeedbackReason(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs"
            />
          </div>

          <button
            onClick={handleRejectOrChanges}
            disabled={!feedbackReason.trim()}
            className={`w-full py-2.5 font-bold rounded-xl transition-colors disabled:opacity-50 ${
              modalAction === 'reject'
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-amber-600 hover:bg-amber-500 text-white'
            }`}
          >
            {modalAction === 'reject' ? 'Confirm Rejection' : 'Send Correction Request'}
          </button>
        </div>
      </Modal>
    </div>
  );
};


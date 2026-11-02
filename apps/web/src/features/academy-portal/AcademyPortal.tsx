import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import {
  LayoutDashboard,
  CalendarCheck,
  Building,
  CreditCard,
  BarChart3,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Phone,
  Mail,
  UserCheck,
  PlusCircle,
  Check,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

export const AcademyPortal: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'overview' | 'trials' | 'profile' | 'subscription' | 'reports'>('overview');

  const [academy, setAcademy] = useState<any | null>(null);
  const [trials, setTrials] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total: 0, pending: 0, confirmed: 0, completed: 0, enrolled: 0, conversionRate: 0 });
  const [subscription, setSubscription] = useState<any | null>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  // Status update modal state
  const [statusModalTrial, setStatusModalTrial] = useState<any | null>(null);
  const [nextStatus, setNextStatus] = useState<string>('CONFIRMED');
  const [statusNotes, setStatusNotes] = useState<string>('');

  // Enrolment modal state
  const [enrolModalTrial, setEnrolModalTrial] = useState<any | null>(null);
  const [enrolBatch, setEnrolBatch] = useState<string>('Weekend Junior Elite Batch');
  const [enrolNotes, setEnrolNotes] = useState<string>('');

  // Checkout modal
  const [checkoutPlan, setCheckoutPlan] = useState<any | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate('/login');
    }
  }, [isLoading, isAuthenticated, navigate]);

  const loadPortalData = async () => {
    setLoadingData(true);
    try {
      const myAcRes = await api.get('/academies/portal/my-academy');
      if (myAcRes.data.success && myAcRes.data.data) {
        const ac = myAcRes.data.data;
        setAcademy(ac);

        const [trialsRes, statsRes, subRes, plansRes, invRes] = await Promise.all([
          api.get(`/trials/academy/${ac.id}`),
          api.get(`/trials/academy/${ac.id}/stats`),
          api.get(`/subscriptions/academy/${ac.id}`),
          api.get('/subscriptions/plans'),
          api.get(`/subscriptions/academy/${ac.id}/invoices`),
        ]);

        if (trialsRes.data.success) setTrials(trialsRes.data.data || []);
        if (statsRes.data.success) setStats(statsRes.data.data);
        if (subRes.data.success) setSubscription(subRes.data.data);
        if (plansRes.data.success) setPlans(plansRes.data.data || []);
        if (invRes.data.success) setInvoices(invRes.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load academy portal data', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadPortalData();
    }
  }, [isAuthenticated]);

  const handleUpdateStatus = async () => {
    if (!statusModalTrial) return;
    try {
      await api.patch(`/trials/${statusModalTrial.id}/status`, {
        status: nextStatus,
        notes: statusNotes,
      });
      setStatusModalTrial(null);
      setStatusNotes('');
      await loadPortalData();
    } catch (err) {
      console.error('Failed to update trial status', err);
    }
  };

  const handleRecordEnrolment = async (outcome: 'ENROLLED' | 'NOT_ENROLLED') => {
    if (!enrolModalTrial) return;
    try {
      await api.post(`/trials/${enrolModalTrial.id}/enrol`, {
        enrolmentOutcome: outcome,
        enrolledBatch: enrolBatch,
        feedbackNotes: enrolNotes,
      });
      setEnrolModalTrial(null);
      setEnrolNotes('');
      await loadPortalData();
    } catch (err) {
      console.error('Failed to record enrolment', err);
    }
  };

  const handleSimulatePayment = async () => {
    if (!checkoutPlan || !academy) return;
    setCheckoutLoading(true);
    try {
      // 1. Create order
      const orderRes = await api.post('/subscriptions/checkout', {
        tier: checkoutPlan.tier,
        academyId: academy.id,
      });

      if (orderRes.data.success) {
        const orderData = orderRes.data.data;
        // 2. Verify payment (Razorpay test mode simulation)
        await api.post('/subscriptions/verify', {
          academyId: academy.id,
          razorpayOrderId: orderData.orderId,
          razorpayPaymentId: `pay_sim_${Date.now()}`,
          tier: checkoutPlan.tier,
        });

        setCheckoutPlan(null);
        await loadPortalData();
      }
    } catch (err) {
      console.error('Checkout error', err);
    } finally {
      setCheckoutLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400" />
      </div>
    );
  }

  if (!academy) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-20 px-4 text-center">
        <div className="max-w-md mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl">
          <Building className="w-12 h-12 text-blue-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white">No Academy Profile Linked</h2>
          <p className="text-sm text-slate-400 mt-2">
            You don&apos;t have an academy registered under this account yet. Register your academy to begin receiving trial enquiries.
          </p>
          <button
            onClick={() => navigate('/list-your-academy')}
            className="mt-6 w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition-all shadow-lg"
          >
            Register Your Academy
          </button>
        </div>
      </div>
    );
  }

  // Chart data
  const statusCounts = [
    { name: 'Pending', count: stats.pending, color: '#F59E0B' },
    { name: 'Confirmed', count: stats.confirmed, color: '#3B82F6' },
    { name: 'Completed', count: stats.completed, color: '#8B5CF6' },
    { name: 'Enrolled', count: stats.enrolled, color: '#10B981' },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-black">
              {academy.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-white">{academy.name}</h1>
                <Badge variant={academy.verificationStatus === 'APPROVED' ? 'verified' : 'warning'}>
                  {academy.verificationStatus}
                </Badge>
              </div>
              <p className="text-xs text-slate-400">
                {academy.locations?.map((l: any) => l.locality).join(', ') || 'Chennai'}
              </p>
            </div>
          </div>

          {/* Active plan status */}
          <div className="flex items-center gap-2">
            <div className="text-right text-xs">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Active Tier</span>
              <span className="font-bold text-emerald-400">
                {subscription?.plan?.name || 'Sports Ghuru Basic'}
              </span>
            </div>
            <button
              onClick={() => setActiveTab('subscription')}
              className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 rounded-lg text-xs font-bold transition-colors"
            >
              Upgrade
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-slate-800 pb-4">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'trials', label: `Trial Enquiries (${stats.pending} New)`, icon: CalendarCheck },
            { id: 'subscription', label: 'Subscription & Plans', icon: CreditCard },
            { id: 'reports', label: 'Conversion Reports', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold uppercase text-slate-400">Total Enquiries</span>
                <p className="text-3xl font-black text-white mt-1">{stats.total}</p>
              </div>

              <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-5">
                <span className="text-[11px] font-bold uppercase text-amber-400">Pending Response</span>
                <p className="text-3xl font-black text-amber-400 mt-1">{stats.pending}</p>
              </div>

              <div className="bg-slate-900 border border-blue-500/30 rounded-2xl p-5">
                <span className="text-[11px] font-bold uppercase text-blue-400">Confirmed Trials</span>
                <p className="text-3xl font-black text-blue-400 mt-1">{stats.confirmed}</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <span className="text-[11px] font-bold uppercase text-slate-400">Completed</span>
                <p className="text-3xl font-black text-white mt-1">{stats.completed}</p>
              </div>

              <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 col-span-2 lg:col-span-1">
                <span className="text-[11px] font-bold uppercase text-emerald-400">Admissions (Enrolled)</span>
                <div className="flex items-baseline justify-between mt-1">
                  <p className="text-3xl font-black text-emerald-400">{stats.enrolled}</p>
                  <span className="text-xs font-bold text-slate-400">{stats.conversionRate}% Rate</span>
                </div>
              </div>
            </div>

            {/* Recent Pending Trials */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-white">Recent Trial Enquiries</h3>
                <button
                  onClick={() => setActiveTab('trials')}
                  className="text-xs font-bold text-blue-400 hover:text-blue-300"
                >
                  View All Enquiries
                </button>
              </div>

              {trials.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No trial enquiries received yet.</p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {trials.slice(0, 5).map((t) => (
                    <div key={t.id} className="py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">{t.participantName}</span>
                          <span className="text-slate-400 font-normal">({t.participantAge} yrs)</span>
                          <Badge variant="sport">{t.sport}</Badge>
                        </div>
                        <p className="text-slate-400 mt-1">
                          Parent: <strong className="text-slate-300">{t.guardianName}</strong> • {t.guardianPhone}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <Badge variant={t.status === 'PENDING' ? 'warning' : 'info'}>
                          {t.status}
                        </Badge>
                        <button
                          onClick={() => setStatusModalTrial(t)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg transition-colors"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TRIAL ENQUIRIES PIPELINE */}
        {activeTab === 'trials' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">Trial Enquiries & Enrolments</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Review incoming requests, confirm practice slots, and log student enrolment outcomes.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-400">{trials.length} Total Enquiries</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-bold border-b border-slate-800">
                  <tr>
                    <th className="px-6 py-4">Participant</th>
                    <th className="px-6 py-4">Sport & Slot</th>
                    <th className="px-6 py-4">Parent / Contact</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {trials.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-bold text-white text-sm block">{t.participantName}</span>
                        <span className="text-slate-400">{t.participantAge} Years Old</span>
                      </td>

                      <td className="px-6 py-4">
                        <span className="font-semibold text-blue-400 block">{t.sport}</span>
                        <span className="text-slate-400">{t.preferredDate} • {t.preferredTimeSlot}</span>
                      </td>

                      <td className="px-6 py-4">
                        <span className="font-semibold text-white block">{t.guardianName}</span>
                        <span className="text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-emerald-400" />
                          {t.guardianPhone}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <Badge
                          variant={
                            t.status === 'ENROLLED'
                              ? 'success'
                              : t.status === 'CONFIRMED'
                              ? 'info'
                              : t.status === 'PENDING'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {t.status}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 text-right space-x-2">
                        {t.status !== 'ENROLLED' && (
                          <button
                            onClick={() => setStatusModalTrial(t)}
                            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-lg transition-colors"
                          >
                            Update Status
                          </button>
                        )}

                        {t.status === 'COMPLETED' && (
                          <button
                            onClick={() => setEnrolModalTrial(t)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition-colors shadow-sm"
                          >
                            Record Admission
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: SUBSCRIPTION & PLANS */}
        {activeTab === 'subscription' && (
          <div className="space-y-8">
            {/* Current Status */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase font-bold text-slate-400">Current Plan</span>
                <h3 className="text-2xl font-black text-white mt-1">
                  {subscription?.plan?.name || 'Sports Ghuru Basic'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Next automated renewal: {subscription?.endDate ? new Date(subscription.endDate).toLocaleDateString() : 'Next Month'}
                </p>
              </div>

              <Badge variant="verified" className="text-sm px-4 py-1.5">
                Verified Academy Active
              </Badge>
            </div>

            {/* Plans Grid */}
            <div>
              <h3 className="text-xl font-bold text-white mb-2">Available Subscription Tiers</h3>
              <p className="text-xs text-slate-400 mb-6">
                Expand your visibility across Chennai, manage multiple branch grounds, and unlock priority search ranking.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {plans.map((p) => {
                  const isCurrent = subscription?.plan?.tier === p.tier;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-6 border flex flex-col justify-between transition-all ${
                        p.tier === 'PREMIUM'
                          ? 'bg-gradient-to-b from-blue-950/60 to-slate-900 border-blue-500/40 shadow-xl'
                          : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="text-lg font-bold text-white">{p.name}</h4>
                          {p.tier === 'PREMIUM' && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-[10px] font-black uppercase">
                              RECOMMENDED
                            </span>
                          )}
                        </div>

                        <div className="flex items-baseline gap-1 mb-4">
                          <span className="text-3xl font-black text-white">₹{p.priceInr.toLocaleString()}</span>
                          <span className="text-xs text-slate-400">/month</span>
                        </div>

                        <p className="text-xs text-slate-300 mb-6 leading-relaxed">{p.description}</p>

                        <div className="space-y-2.5 pt-4 border-t border-slate-800 text-xs text-slate-300">
                          {p.features?.map((feat: string) => (
                            <div key={feat} className="flex items-start gap-2">
                              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-8 pt-4 border-t border-slate-800">
                        {isCurrent ? (
                          <div className="w-full py-2.5 text-center bg-slate-800 text-slate-400 font-bold rounded-xl text-xs">
                            Current Active Plan
                          </div>
                        ) : (
                          <button
                            onClick={() => setCheckoutPlan(p)}
                            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs transition-colors shadow-md"
                          >
                            Select Plan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Invoices List */}
            {invoices.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h4 className="text-sm font-bold text-white mb-4">Billing & Payment Invoices</h4>
                <div className="divide-y divide-slate-800 text-xs">
                  {invoices.map((inv) => (
                    <div key={inv.id} className="py-3 flex items-center justify-between text-slate-300">
                      <div>
                        <span className="font-semibold text-white block">Order Ref: {inv.razorpayOrderId}</span>
                        <span className="text-slate-400">Paid via {inv.paymentMethod} • {new Date(inv.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-emerald-400 text-sm">₹{inv.amountInr}</span>
                        <Badge variant="success" className="ml-2">PAID</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CONVERSION REPORTS */}
        {activeTab === 'reports' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Bar Chart */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-base font-bold text-white mb-4">Trial Enquiries by Lifecycle</h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusCounts}>
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff' }}
                      />
                      <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Conversion Stats Summary */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-base font-bold text-white mb-2">Admissions Conversion Rate</h3>
                  <p className="text-xs text-slate-400">
                    Proportion of completed free trial sessions that converted into paid student enrolments.
                  </p>

                  <div className="mt-8 flex items-center gap-6">
                    <div className="w-28 h-28 rounded-full bg-emerald-500/10 border-4 border-emerald-500 flex items-center justify-center">
                      <span className="text-2xl font-black text-emerald-400">{stats.conversionRate}%</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <span className="text-slate-400 block">Total Completed Trials:</span>
                        <span className="font-bold text-white text-base">{stats.completed}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Total Enrolled Students:</span>
                        <span className="font-bold text-emerald-400 text-base">{stats.enrolled}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400">
                  Tip: Confirming trial enquiries within 2 hours increases attendance by up to 45%.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: Update Status */}
      <Modal
        isOpen={!!statusModalTrial}
        onClose={() => setStatusModalTrial(null)}
        title="Update Trial Status"
        subtitle={`Participant: ${statusModalTrial?.participantName}`}
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Status</label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="CONTACTED">CONTACTED (Spoke with guardian)</option>
              <option value="CONFIRMED">CONFIRMED (Time slot locked)</option>
              <option value="RESCHEDULED">RESCHEDULED</option>
              <option value="COMPLETED">COMPLETED (Attended practice)</option>
              <option value="NO_SHOW">NO_SHOW (Did not attend)</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Coordinator Notes</label>
            <textarea
              rows={3}
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="e.g. Confirmed attendance for Tuesday 7:00 AM morning batch."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <button
            onClick={handleUpdateStatus}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl transition-colors"
          >
            Save Status Update
          </button>
        </div>
      </Modal>

      {/* MODAL 2: Record Enrolment */}
      <Modal
        isOpen={!!enrolModalTrial}
        onClose={() => setEnrolModalTrial(null)}
        title="Record Student Enrolment"
        subtitle={`Did ${enrolModalTrial?.participantName} join your academy?`}
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-300 mb-1">Batch Name</label>
            <input
              type="text"
              value={enrolBatch}
              onChange={(e) => setEnrolBatch(e.target.value)}
              placeholder="e.g. Weekend Morning Junior Batch"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">Remarks</label>
            <textarea
              rows={2}
              value={enrolNotes}
              onChange={(e) => setEnrolNotes(e.target.value)}
              placeholder="e.g. Paid quarterly advance for equipment and training."
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => handleRecordEnrolment('ENROLLED')}
              className="py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors"
            >
              Confirm Enrolled ✅
            </button>
            <button
              onClick={() => handleRecordEnrolment('NOT_ENROLLED')}
              className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition-colors"
            >
              Did Not Enrol
            </button>
          </div>
        </div>
      </Modal>

      {/* MODAL 3: Checkout Simulation */}
      <Modal
        isOpen={!!checkoutPlan}
        onClose={() => setCheckoutPlan(null)}
        title="Activate Subscription"
        subtitle={checkoutPlan?.name}
      >
        <div className="space-y-4 text-xs text-slate-300">
          <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700 space-y-2">
            <div className="flex justify-between">
              <span>Plan:</span>
              <strong className="text-white">{checkoutPlan?.name}</strong>
            </div>
            <div className="flex justify-between">
              <span>Price:</span>
              <strong className="text-white">₹{checkoutPlan?.priceInr}/month</strong>
            </div>
            <div className="flex justify-between">
              <span>Billing Gateway:</span>
              <span className="text-emerald-400 font-semibold">Razorpay Test Gateway (UPI / Cards)</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Clicking &apos;Authorize Test Payment&apos; simulates an instant verified Razorpay transaction and activates your academy&apos;s subscription tier immediately.
          </p>

          <button
            onClick={handleSimulatePayment}
            disabled={checkoutLoading}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 text-white font-bold rounded-xl transition-all disabled:opacity-50"
          >
            {checkoutLoading ? 'Processing Payment...' : `Authorize Test Payment of ₹${checkoutPlan?.priceInr}`}
          </button>
        </div>
      </Modal>
    </div>
  );
};


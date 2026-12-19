import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Badge } from '../../components/common/Badge.js';
import { Modal } from '../../components/common/Modal.js';
import { CourseManagerPanel } from '../../components/courses/CourseManagerPanel.js';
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
  GraduationCap,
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

/**
 * Lazily injects the Razorpay Checkout script. Kept out of index.html so the
 * payment SDK is only fetched when an academy owner actually starts a checkout.
 */
let razorpayScriptPromise: Promise<void> | null = null;
function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as any).Razorpay) return Promise.resolve();
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error('Unable to load the payment gateway. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
  return razorpayScriptPromise;
}

export const AcademyPortal: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<
    'overview' | 'trials' | 'students' | 'attendance' | 'fees' | 'courses' | 'profile' | 'subscription' | 'reports'
  >(searchParams.get('tab') === 'courses' ? 'courses' : 'overview');

  const [academy, setAcademy] = useState<any | null>(null);
  const [trials, setTrials] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ total: 0, pending: 0, confirmed: 0, completed: 0, enrolled: 0, conversionRate: 0 });
  const [subscription, setSubscription] = useState<any | null>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [roi, setRoi] = useState<any | null>(null);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  // Academy OS Operational State
  const [osOverview, setOsOverview] = useState<any | null>(null);
  const [batchesList, setBatchesList] = useState<any[]>([]);
  const [studentsList, setStudentsList] = useState<any[]>([]);
  const [feeInvoicesList, setFeeInvoicesList] = useState<any[]>([]);
  const [osMsg, setOsMsg] = useState<string>('');
  const [batchForm, setBatchForm] = useState({ name: '', sport: 'Cricket', ageGroup: 'U-16', scheduleText: 'Mon, Wed, Fri • 5 PM', maxCapacity: 20, monthlyFeeInr: 2500 });
  const [studentForm, setStudentForm] = useState({ studentName: '', guardianName: '', guardianPhone: '', sport: 'Cricket', ageCategory: 'U-16', batchId: '', athleteCodeOrSlug: '' });
  const [invoiceForm, setInvoiceForm] = useState({ studentId: '', title: 'Monthly Coaching Fee', amountInr: 2500, dueDate: new Date().toISOString().slice(0, 10) });
  const [attBatchId, setAttBatchId] = useState<string>('');
  const [attDate, setAttDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [attMap, setAttMap] = useState<Record<string, string>>({});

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
  const [checkoutError, setCheckoutError] = useState<string>('');

  // Brand Profile Editor state
  const [profileSaving, setProfileSaving] = useState<boolean>(false);
  const [profileMsg, setProfileMsg] = useState<string>('');
  const [profileForm, setProfileForm] = useState({
    name: '',
    tagline: '',
    description: '',
    contactPhone: '',
    contactEmail: '',
    websiteUrl: '',
    monthlyFeeMin: 1500,
    monthlyFeeMax: 4500,
    logoUrl: '',
    coverImageUrl: '',
  });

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
        setProfileForm({
          name: ac.name || '',
          tagline: ac.tagline || '',
          description: ac.description || '',
          contactPhone: ac.contactPhone || '',
          contactEmail: ac.contactEmail || '',
          websiteUrl: ac.websiteUrl || '',
          monthlyFeeMin: ac.monthlyFeeMin ?? 1500,
          monthlyFeeMax: ac.monthlyFeeMax ?? 4500,
          logoUrl: ac.logoUrl || '',
          coverImageUrl: ac.coverImageUrl || '',
        });

        const [trialsRes, statsRes, subRes, plansRes, invRes, osOvRes, batchesRes, studentsRes, feeInvRes, roiRes] = await Promise.all([
          api.get(`/trials/academy/${ac.id}`),
          api.get(`/trials/academy/${ac.id}/stats`),
          api.get(`/subscriptions/academy/${ac.id}`),
          api.get('/subscriptions/plans'),
          api.get(`/subscriptions/academy/${ac.id}/invoices`),
          api.get(`/academy-os/${ac.id}/overview`),
          api.get(`/academy-os/${ac.id}/batches`),
          api.get(`/academy-os/${ac.id}/students`),
          api.get(`/academy-os/${ac.id}/invoices`),
          api.get(`/academy-os/${ac.id}/roi`),
        ]);

        if (trialsRes.data.success) setTrials(trialsRes.data.data || []);
        if (statsRes.data.success) setStats(statsRes.data.data);
        if (subRes.data.success) setSubscription(subRes.data.data);
        if (plansRes.data.success) setPlans(plansRes.data.data || []);
        if (invRes.data.success) setInvoices(invRes.data.data || []);
        if (osOvRes.data.success) setOsOverview(osOvRes.data.data);
        if (batchesRes.data.success) {
          const bList = batchesRes.data.data || [];
          setBatchesList(bList);
          if (!attBatchId && bList.length > 0) setAttBatchId(bList[0].id);
        }
        if (studentsRes.data.success) setStudentsList(studentsRes.data.data || []);
        if (feeInvRes.data.success) setFeeInvoicesList(feeInvRes.data.data || []);
        if (roiRes.data.success) setRoi(roiRes.data.data);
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
    setCheckoutError('');
    try {
      // 1. Create the order server-side. The amount is fixed by the API from the
      // plan record, never sent by the browser.
      const orderRes = await api.post('/subscriptions/checkout', {
        tier: checkoutPlan.tier,
        academyId: academy.id,
      });

      if (!orderRes.data.success) throw new Error('Could not start checkout');
      const orderData = orderRes.data.data;

      if (orderData.mode === 'mock') {
        // Sandbox/demo environments only. The API refuses this path in production.
        await api.post('/subscriptions/verify', {
          academyId: academy.id,
          razorpayOrderId: orderData.orderId,
          razorpayPaymentId: `pay_sim_${Date.now()}`,
          tier: checkoutPlan.tier,
        });
        setCheckoutPlan(null);
        await loadPortalData();
        return;
      }

      // 2. Live payments: open Razorpay Checkout and verify the signed result.
      await loadRazorpayCheckout();

      const RazorpayCtor = (window as any).Razorpay;
      if (!RazorpayCtor) throw new Error('Payment gateway failed to load. Please retry.');

      const checkout = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Sports Ghuru',
        description: `${orderData.plan?.name || checkoutPlan.name} — ${orderData.academyName || academy.name}`,
        order_id: orderData.orderId,
        prefill: { name: academy.contactPerson || '', email: academy.contactEmail || '' },
        theme: { color: '#10b981' },
        handler: async (response: any) => {
          try {
            await api.post('/subscriptions/verify', {
              academyId: academy.id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              tier: checkoutPlan.tier,
            });
            setCheckoutPlan(null);
            await loadPortalData();
          } catch (err: any) {
            setCheckoutError(
              err?.response?.data?.error?.message || 'Payment could not be verified. Please contact support.'
            );
          } finally {
            setCheckoutLoading(false);
          }
        },
        modal: {
          ondismiss: () => setCheckoutLoading(false),
        },
      });

      checkout.on('payment.failed', (resp: any) => {
        setCheckoutError(resp?.error?.description || 'Payment failed. Please try again.');
        setCheckoutLoading(false);
      });

      checkout.open();
      return;
    } catch (err: any) {
      setCheckoutError(err?.response?.data?.error?.message || err?.message || 'Checkout failed');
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
              <span className="text-slate-400 block text-xs uppercase font-semibold">Active Tier</span>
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
        <div className="flex items-center gap-2 mb-8 border-b border-slate-800 pb-4 overflow-x-auto no-scrollbar">
          {[
            { id: 'overview', label: 'Overview', icon: LayoutDashboard },
            { id: 'trials', label: `Trial Enquiries (${stats.pending} New)`, icon: CalendarCheck },
            { id: 'students', label: `Students & Batches (${studentsList.length})`, icon: Users },
            { id: 'courses', label: 'Training Courses', icon: GraduationCap },
            { id: 'attendance', label: 'Attendance', icon: UserCheck },
            { id: 'fees', label: `Fees & Invoices (${feeInvoicesList.length})`, icon: CreditCard },
            { id: 'profile', label: 'Brand Profile', icon: Building },
            { id: 'subscription', label: 'Subscription & Plans', icon: Sparkles },
            { id: 'reports', label: 'Conversion Reports', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`min-h-[42px] flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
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
                <span className="text-xs font-bold uppercase text-slate-400">Total Enquiries</span>
                <p className="text-3xl font-black text-white mt-1">{stats.total}</p>
              </div>

              <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-5">
                <span className="text-xs font-bold uppercase text-amber-400">Pending Response</span>
                <p className="text-3xl font-black text-amber-400 mt-1">{stats.pending}</p>
              </div>

              <div className="bg-slate-900 border border-blue-500/30 rounded-2xl p-5">
                <span className="text-xs font-bold uppercase text-blue-400">Confirmed Trials</span>
                <p className="text-3xl font-black text-blue-400 mt-1">{stats.confirmed}</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <span className="text-xs font-bold uppercase text-slate-400">Completed</span>
                <p className="text-3xl font-black text-white mt-1">{stats.completed}</p>
              </div>

              <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 col-span-2 lg:col-span-1">
                <span className="text-xs font-bold uppercase text-emerald-400">Admissions (Enrolled)</span>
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
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-400">{trials.length} Total Enquiries</span>
                <button
                  type="button"
                  onClick={() => loadPortalData()}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
                >
                  Refresh
                </button>
              </div>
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

        {/* TAB 3: BRAND PROFILE & VERIFICATION */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setProfileSaving(true);
                setProfileMsg('');
                try {
                  await api.put(`/academies/${academy.id}`, profileForm);
                  setProfileMsg('Academy brand profile updated!');
                  await loadPortalData();
                } catch (err: any) {
                  setProfileMsg(err.response?.data?.error?.message || 'Failed to update academy profile');
                } finally {
                  setProfileSaving(false);
                }
              }}
              className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Building className="w-4 h-4 text-blue-400" /> Academy Brand & Profile Editor
                </h3>
                <Badge variant={academy.verificationStatus === 'APPROVED' ? 'verified' : 'warning'}>
                  {academy.verificationStatus}
                </Badge>
              </div>

              {academy.rejectionReason && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
                  <strong>Admin Feedback:</strong> {academy.rejectionReason}
                </div>
              )}

              {profileMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">
                  {profileMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1">Academy Name *</label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1">Tagline</label>
                  <input
                    type="text"
                    value={profileForm.tagline}
                    onChange={(e) => setProfileForm({ ...profileForm, tagline: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    value={profileForm.contactPhone}
                    onChange={(e) => setProfileForm({ ...profileForm, contactPhone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={profileForm.contactEmail}
                    onChange={(e) => setProfileForm({ ...profileForm, contactEmail: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Min Monthly Fee (₹)</label>
                  <input
                    type="number"
                    value={profileForm.monthlyFeeMin}
                    onChange={(e) => setProfileForm({ ...profileForm, monthlyFeeMin: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Max Monthly Fee (₹)</label>
                  <input
                    type="number"
                    value={profileForm.monthlyFeeMax}
                    onChange={(e) => setProfileForm({ ...profileForm, monthlyFeeMax: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Logo URL</label>
                  <input
                    type="url"
                    value={profileForm.logoUrl}
                    onChange={(e) => setProfileForm({ ...profileForm, logoUrl: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Cover Image URL</label>
                  <input
                    type="url"
                    value={profileForm.coverImageUrl}
                    onChange={(e) => setProfileForm({ ...profileForm, coverImageUrl: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-300 mb-1">About Academy</label>
                  <textarea
                    rows={3}
                    value={profileForm.description}
                    onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl"
              >
                {profileSaving ? 'Saving...' : 'Save Academy Brand Profile'}
              </button>
            </form>

            {/* Live Brand Card Preview */}
            <div className="lg:col-span-5 bg-gradient-to-br from-blue-950/90 via-slate-900 to-slate-950 border-2 border-blue-500/50 rounded-3xl overflow-hidden shadow-2xl">
              <div className="h-32 bg-slate-800 relative">
                {profileForm.coverImageUrl && (
                  <img src={profileForm.coverImageUrl} alt="Cover" className="w-full h-full object-cover opacity-70" loading="lazy" decoding="async" />
                )}
                <div className="absolute top-3 right-3">
                  <Badge variant={academy.verificationStatus === 'APPROVED' ? 'verified' : 'warning'}>
                    {academy.verificationStatus}
                  </Badge>
                </div>
              </div>
              <div className="p-6 -mt-10 relative z-10 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-slate-900 border-2 border-blue-400 flex items-center justify-center overflow-hidden shadow-xl">
                  {profileForm.logoUrl ? (
                    <img src={profileForm.logoUrl} alt="Logo" className="w-full h-full object-cover" loading="lazy" decoding="async" />
                  ) : (
                    <span className="text-2xl font-black text-blue-400">{profileForm.name.charAt(0) || 'A'}</span>
                  )}
                </div>
                <div>
                  <h4 className="text-xl font-black text-white">{profileForm.name || 'Academy Name'}</h4>
                  <p className="text-xs text-blue-300 font-semibold">{profileForm.tagline || 'Your academy tagline'}</p>
                </div>
                <p className="text-xs text-slate-300 line-clamp-3">{profileForm.description}</p>
                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Monthly Fee Range</span>
                  <span className="font-black text-emerald-400">
                    ₹{profileForm.monthlyFeeMin} – ₹{profileForm.monthlyFeeMax}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SUBSCRIPTION & PLANS */}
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
                            <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 text-xs font-black uppercase">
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
            {/* Academy ROI — what Sports Ghuru delivered this month */}
            {roi && (
              <div className="bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-900 border border-emerald-500/25 rounded-2xl p-6 space-y-5">
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-emerald-400" />
                    Academy ROI — {roi.month}
                  </h3>
                  <p className="text-sm text-emerald-200 font-bold mt-1">{roi.headline}</p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Trials received</p>
                    <p className="text-2xl font-black text-white mt-1">{roi.trials.thisMonth}</p>
                    <p className="text-[11px] text-slate-500">{roi.trials.total} all-time</p>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Trial conversion</p>
                    <p className="text-2xl font-black text-white mt-1">{roi.trials.conversionRate}%</p>
                    <p className="text-[11px] text-slate-500">{roi.trials.enrolled} enrolled of {roi.trials.decided} decided</p>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Fees collected (month)</p>
                    <p className="text-2xl font-black text-white mt-1">₹{roi.fees.collectedThisMonthInr.toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-slate-500">₹{roi.fees.collectedAllInr.toLocaleString('en-IN')} all-time · ₹{roi.fees.outstandingInr.toLocaleString('en-IN')} outstanding</p>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                    <p className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Batch fill rate</p>
                    <p className="text-2xl font-black text-white mt-1">{roi.batches.overallFillRate}%</p>
                    <p className="text-[11px] text-slate-500">{roi.batches.totalEnrolled} of {roi.batches.totalCapacity} seats filled</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                    <h4 className="text-xs font-black uppercase tracking-wide text-slate-300">Batch fill</h4>
                    <div className="space-y-2 mt-3">
                      {roi.batches.byBatch.length === 0 && <p className="text-xs text-slate-500">No active batches yet.</p>}
                      {roi.batches.byBatch.map((b: any) => (
                        <div key={b.batchId}>
                          <div className="flex justify-between text-[11px] text-slate-400">
                            <span className="font-bold text-slate-200">{b.batchName}</span>
                            <span>{b.enrolled}/{b.capacity} · {b.fillRate}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-800 overflow-hidden mt-1">
                            <div className={`h-full rounded-full ${b.fillRate >= 90 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, b.fillRate)}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                    <h4 className="text-xs font-black uppercase tracking-wide text-slate-300 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-400" />
                      Students at risk ({roi.attendance.atRiskCount})
                    </h4>
                    {roi.attendance.studentsAtRisk.length === 0 ? (
                      <p className="text-xs text-slate-500 mt-3">No attendance risks detected in the last 45 days. Great retention!</p>
                    ) : (
                      <div className="space-y-2 mt-3 max-h-56 overflow-y-auto pr-1">
                        {roi.attendance.studentsAtRisk.map((s: any) => (
                          <div key={s.studentId} className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2">
                            <span className="min-w-0">
                              <span className="block text-xs font-bold text-white truncate">{s.studentName}{s.batchName ? ` · ${s.batchName}` : ''}</span>
                              <span className="block text-[11px] text-slate-500">{s.reason}</span>
                            </span>
                            <span className="text-xs font-black text-amber-300 tabular-nums shrink-0">
                              {s.recentRate}%{s.priorRate !== null ? ` (was ${s.priorRate}%)` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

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

        {/* TAB: STUDENTS & BATCHES (ACADEMY OS) */}
        {activeTab === 'students' && (
          <div className="space-y-6 text-xs">
            {osMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">{osMsg}</div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Create Batch */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.post(`/academy-os/${academy.id}/batches`, batchForm);
                  setOsMsg('Batch created!');
                  setBatchForm({ ...batchForm, name: '' });
                  loadPortalData();
                }}
                className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <h3 className="text-sm font-black text-white">Create Training Batch</h3>
                <input type="text" required placeholder="Batch Name (e.g. U-16 Evening Pro)" value={batchForm.name} onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" required placeholder="Sport" value={batchForm.sport} onChange={(e) => setBatchForm({ ...batchForm, sport: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                  <input type="text" placeholder="Age Group" value={batchForm.ageGroup} onChange={(e) => setBatchForm({ ...batchForm, ageGroup: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                  <input type="number" placeholder="Capacity" value={batchForm.maxCapacity} onChange={(e) => setBatchForm({ ...batchForm, maxCapacity: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                  <input type="number" placeholder="Monthly Fee (₹)" value={batchForm.monthlyFeeInr} onChange={(e) => setBatchForm({ ...batchForm, monthlyFeeInr: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                </div>
                <input type="text" placeholder="Schedule (e.g. Mon/Wed/Fri 5-7 PM)" value={batchForm.scheduleText} onChange={(e) => setBatchForm({ ...batchForm, scheduleText: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl">Create Batch</button>

                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="font-bold text-slate-300">Active Batches ({batchesList.length})</div>
                  {batchesList.map((b) => (
                    <div key={b.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-white">{b.name} ({b.sport})</div>
                        <div className="text-xs text-slate-400">{b.scheduleText} • ₹{b.monthlyFeeInr}/mo</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">{b.enrolledCount || 0}/{b.maxCapacity}</span>
                    </div>
                  ))}
                </div>
              </form>

              {/* Enroll Student + Directory */}
              <div className="lg:col-span-7 space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.post(`/academy-os/${academy.id}/students`, studentForm);
                    setOsMsg('Student enrolled & linked!');
                    setStudentForm({ ...studentForm, studentName: '', guardianName: '', guardianPhone: '', athleteCodeOrSlug: '' });
                    loadPortalData();
                  }}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
                >
                  <h3 className="text-sm font-black text-white">Enroll Student (Links to Central Athlete Profile)</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input type="text" required placeholder="Student Full Name *" value={studentForm.studentName} onChange={(e) => setStudentForm({ ...studentForm, studentName: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                    <input type="text" placeholder="Athlete ID / Slug (optional, e.g. SG-ATH-1006)" value={studentForm.athleteCodeOrSlug} onChange={(e) => setStudentForm({ ...studentForm, athleteCodeOrSlug: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                    <input type="text" placeholder="Guardian Name" value={studentForm.guardianName} onChange={(e) => setStudentForm({ ...studentForm, guardianName: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                    <input type="tel" placeholder="Guardian Phone" value={studentForm.guardianPhone} onChange={(e) => setStudentForm({ ...studentForm, guardianPhone: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                    <input type="text" required placeholder="Sport" value={studentForm.sport} onChange={(e) => setStudentForm({ ...studentForm, sport: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                    <select value={studentForm.batchId} onChange={(e) => setStudentForm({ ...studentForm, batchId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                      <option value="">Assign Batch (Optional)</option>
                      {batchesList.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl">Enroll Student</button>
                </form>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2">
                  <h3 className="text-sm font-black text-white">Student Directory ({studentsList.length})</h3>
                  {studentsList.length === 0 ? (
                    <p className="text-slate-400">No students enrolled yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {studentsList.map((st) => (
                        <div key={st.id} className="py-2.5 flex items-center justify-between">
                          <div>
                            <div className="font-bold text-white flex items-center gap-2">
                              {st.studentName}
                              {st.athleteProfileId && <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-xs">Linked Athlete</span>}
                            </div>
                            <div className="text-xs text-slate-400">{st.sport} • {st.ageCategory} • Admitted {st.admissionDate}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-bold text-xs">{st.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: ATTENDANCE */}
        {activeTab === 'attendance' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">Session Attendance Register</h3>
                <p className="text-slate-400">Mark daily PRESENT / ABSENT / LATE / EXCUSED for any batch</p>
              </div>
              <div className="flex items-center gap-2">
                <select value={attBatchId} onChange={(e) => setAttBatchId(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                  <option value="">Select Batch</option>
                  {batchesList.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              </div>
            </div>

            {studentsList.filter((s) => !attBatchId || s.batchId === attBatchId).length === 0 ? (
              <p className="text-slate-400">Assign students to this batch in Students &amp; Batches first.</p>
            ) : (
              <div className="space-y-2">
                {studentsList
                  .filter((s) => !attBatchId || s.batchId === attBatchId)
                  .map((st) => (
                    <div key={st.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                      <span className="font-bold text-white">{st.studentName}</span>
                      <div className="flex gap-1.5">
                        {['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].map((statusOpt) => (
                          <button
                            key={statusOpt}
                            type="button"
                            onClick={() => setAttMap({ ...attMap, [st.id]: statusOpt })}
                            className={`px-2.5 py-1 rounded-lg text-xs font-black border ${
                              (attMap[st.id] || 'PRESENT') === statusOpt
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-900 text-slate-400 border-slate-700'
                            }`}
                          >
                            {statusOpt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                <button
                  type="button"
                  onClick={async () => {
                    const targetStudents = studentsList.filter((s) => !attBatchId || s.batchId === attBatchId);
                    await api.post(`/academy-os/${academy.id}/attendance`, {
                      batchId: attBatchId || batchesList[0]?.id,
                      sessionDate: attDate,
                      entries: targetStudents.map((s) => ({ studentId: s.id, status: attMap[s.id] || 'PRESENT' })),
                    });
                    setOsMsg('Attendance saved for ' + attDate);
                    loadPortalData();
                  }}
                  className="mt-2 px-5 py-2.5 bg-emerald-500 text-slate-950 font-black rounded-xl"
                >
                  Save Attendance Register
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB: FEES & INVOICES */}
        {activeTab === 'fees' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post(`/academy-os/${academy.id}/invoices`, invoiceForm);
                setOsMsg('Fee invoice issued!');
                loadPortalData();
              }}
              className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-black text-white">Issue Student Fee Invoice</h3>
              <select required value={invoiceForm.studentId} onChange={(e) => setInvoiceForm({ ...invoiceForm, studentId: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white">
                <option value="">Select Student *</option>
                {studentsList.map((s) => <option key={s.id} value={s.id}>{s.studentName}</option>)}
              </select>
              <input type="text" required placeholder="Invoice Title" value={invoiceForm.title} onChange={(e) => setInvoiceForm({ ...invoiceForm, title: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" required placeholder="Amount (₹)" value={invoiceForm.amountInr} onChange={(e) => setInvoiceForm({ ...invoiceForm, amountInr: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
                <input type="date" value={invoiceForm.dueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-blue-600 text-white font-black rounded-xl">Issue Invoice</button>
              {osOverview && (
                <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-xs text-slate-400">Collected</div>
                    <div className="text-base font-black text-emerald-400">₹{osOverview.collectedRevenueInr}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-xs text-slate-400">Pending Dues</div>
                    <div className="text-base font-black text-amber-400">₹{osOverview.pendingFeesInr}</div>
                  </div>
                </div>
              )}
            </form>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-black text-white">Fee Invoices & Receipts ({feeInvoicesList.length})</h3>
              {feeInvoicesList.length === 0 ? (
                <p className="text-slate-400">No student invoices issued yet.</p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {feeInvoicesList.map((inv) => (
                    <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white">{inv.title}</div>
                        <div className="text-xs text-slate-400">
                          Due: {inv.dueDate} • Paid ₹{inv.paidAmountInr} / ₹{inv.amountInr} {inv.receiptNumber ? `• ${inv.receiptNumber}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={inv.status === 'PAID' ? 'success' : 'warning'}>{inv.status}</Badge>
                        {inv.status !== 'PAID' && (
                          <button
                            onClick={async () => {
                              await api.post(`/academy-os/${academy.id}/invoices/${inv.id}/pay`, { paymentMethod: 'UPI' });
                              setOsMsg('Payment recorded!');
                              loadPortalData();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: TRAINING COURSES */}
        {activeTab === 'courses' && (
          <CourseManagerPanel
            academyId={academy?.id}
            defaultSport={academy?.sports?.[0] || 'Cricket'}
            portalLabel={academy?.name || 'Academy Course Builder'}
          />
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

      {/* MODAL 3: Subscription checkout */}
      <Modal
        isOpen={!!checkoutPlan}
        onClose={() => {
          setCheckoutError('');
          setCheckoutPlan(null);
        }}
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
              <span className="text-emerald-400 font-semibold">Razorpay (UPI / Cards)</span>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            You will be redirected to Razorpay&apos;s secure checkout. Your academy&apos;s subscription activates only after
            the payment is verified with the gateway.
          </p>

          {checkoutError && (
            <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checkoutError}</span>
            </div>
          )}

          <button
            onClick={handleSimulatePayment}
            disabled={checkoutLoading}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-emerald-500 hover:from-blue-500 text-white font-bold rounded-xl transition-all disabled:opacity-50"
          >
            {checkoutLoading ? 'Processing Payment...' : `Pay ₹${checkoutPlan?.priceInr} securely`}
          </button>
        </div>
      </Modal>
    </div>
  );
};


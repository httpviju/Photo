import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  collection,
  getDocs,
  query,
  limit,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  ShieldCheck,
  Users,
  CreditCard,
  Package,
  Settings2,
  Globe,
  ArrowLeft,
  RefreshCw,
  LogOut,
  CheckCircle2,
  XCircle,
  KeyRound,
  Copy,
  Check,
  Plus,
  Trash2,
  Edit3,
  Search,
  Sparkles,
  LayoutDashboard,
  Clock,
  IndianRupee,
  AlertTriangle,
  X,
  Download,
} from 'lucide-react';
import {
  db,
  FIREBASE_PROJECT_ID,
  INITIAL_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
  generateLicenseKey,
  makeSafeDocId,
} from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  AppPublicConfig,
  SubscriptionPlan,
  SubscriptionRequest,
  SubscriptionStatus,
  UserAccount,
} from '../types';
import {
  DEFAULT_ADSTERRA_BOTTOM_KEY,
  DEFAULT_ADSTERRA_HOST,
  DEFAULT_ADSTERRA_SIDEBAR_KEY,
  parseAdsterraSnippet,
} from '../utils/adStorage';
import {
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
  DEFAULT_SUPPORT_WHATSAPP,
  parsePaymentText,
} from '../utils/upi';
import { VLogo } from './VLogo';

type AdminTab =
  | 'overview'
  | 'users'
  | 'requests'
  | 'plans'
  | 'settings'
  | 'netlify';

interface AdminPanelProps {
  onBackToApp: () => void;
}

const DEFAULT_STARTER_PLANS: Array<
  Omit<SubscriptionPlan, 'createdAt' | 'updatedAt'>
> = [
  {
    id: 'free',
    name: 'Free',
    priceInr: 0,
    durationDays: 0,
    maxDailyPrints: 10,
    adsFree: false,
    active: true,
    features: [
      '4×6 sheet print & JPG export',
      'All 8 standard & ID layouts',
      'Basic ad-supported experience',
    ],
  },
  {
    id: 'pro_15days',
    name: 'Pro 15-Day Pass',
    priceInr: 2,
    durationDays: 15,
    maxDailyPrints: 500,
    adsFree: true,
    active: true,
    features: [
      '₹2 every 15 days (Budget Pro)',
      '100% Ad-free studio workspace',
      'Unlimited 300 DPI exports & prints',
      'Personal license key included',
    ],
  },
  {
    id: 'pro_monthly',
    name: 'Pro Monthly',
    priceInr: 199,
    durationDays: 30,
    maxDailyPrints: 500,
    adsFree: true,
    active: true,
    features: [
      '100% Ad-free studio workspace',
      'Unlimited 300 DPI exports & prints',
      'Windows 7 / 10 / 11 license key',
      'Priority WhatsApp support',
    ],
  },
  {
    id: 'studio_yearly',
    name: 'Studio Yearly',
    priceInr: 1499,
    durationDays: 365,
    maxDailyPrints: 5000,
    adsFree: true,
    active: true,
    features: [
      'Everything in Pro Monthly (12 Months)',
      'Save 37% on yearly billing',
      'Dedicated commercial license key',
      'Auto BG removal C# desktop package',
    ],
  },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({ onBackToApp }) => {
  const {
    firebaseUser,
    authReady,
    isAdmin,
    authError,
    signInWithGoogle,
    logout,
    refreshPublicConfig,
    publicConfig,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | SubscriptionStatus>('all');
  const [reqFilter, setReqFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [verifySmsText, setVerifySmsText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // User Edit Modal
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editStatus, setEditStatus] = useState<SubscriptionStatus>('active');
  const [editPlanId, setEditPlanId] = useState<string>('pro_monthly');
  const [editDaysToAdd, setEditDaysToAdd] = useState<number>(30);
  const [editLicenseKey, setEditLicenseKey] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');

  // Plan Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('199');
  const [planDays, setPlanDays] = useState('30');
  const [planMaxPrints, setPlanMaxPrints] = useState('500');
  const [planAdsFree, setPlanAdsFree] = useState(true);
  const [planActive, setPlanActive] = useState(true);
  const [planFeaturesText, setPlanFeaturesText] = useState('');

  // Settings form
  const [settingsForm, setSettingsForm] = useState<Omit<AppPublicConfig, 'updatedAt'>>({
    upiId: DEFAULT_UPI_ID,
    upiPayeeName: DEFAULT_UPI_PAYEE_NAME,
    supportWhatsApp: DEFAULT_SUPPORT_WHATSAPP,
    announcement: '',
    adsEnabled: true,
    adsensePublisherId: '',
    adsenseBottomSlotId: '',
    adsenseSidebarSlotId: '',
    adsterraScriptHost: DEFAULT_ADSTERRA_HOST,
    adsterraBottomKey: DEFAULT_ADSTERRA_BOTTOM_KEY,
    adsterraSidebarKey: DEFAULT_ADSTERRA_SIDEBAR_KEY,
    adsterraBottomWidth: 728,
    adsterraBottomHeight: 90,
    adsterraSidebarWidth: 300,
    adsterraSidebarHeight: 250,
  });

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const loadAllData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [usersSnap, plansSnap, reqsSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'plans'), limit(50))),
        getDocs(query(collection(db, 'subscriptionRequests'), limit(100))),
      ]);

      setUsers(usersSnap.docs.map((d) => d.data() as UserAccount));
      setPlans(
        plansSnap.docs
          .map((d) => d.data() as SubscriptionPlan)
          .sort((a, b) => a.priceInr - b.priceInr)
      );
      setRequests(
        reqsSnap.docs
          .map((d) => d.data() as SubscriptionRequest)
          .sort((a, b) => {
            const ta = a.createdAt?.toDate().getTime() || 0;
            const tb = b.createdAt?.toDate().getTime() || 0;
            return tb - ta;
          })
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, 'admin-dashboard');
      } catch {
        showToast('error', 'Failed to load dashboard data from Firestore.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAllData();
    }
  }, [authReady, isAdmin, loadAllData]);

  useEffect(() => {
    if (publicConfig) {
      setSettingsForm({
        upiId: publicConfig.upiId || DEFAULT_UPI_ID,
        upiPayeeName: publicConfig.upiPayeeName || DEFAULT_UPI_PAYEE_NAME,
        supportWhatsApp: publicConfig.supportWhatsApp || DEFAULT_SUPPORT_WHATSAPP,
        announcement: publicConfig.announcement || '',
        adsEnabled: Boolean(publicConfig.adsEnabled),
        adsensePublisherId: publicConfig.adsensePublisherId || '',
        adsenseBottomSlotId: publicConfig.adsenseBottomSlotId || '',
        adsenseSidebarSlotId: publicConfig.adsenseSidebarSlotId || '',
        adsterraScriptHost: publicConfig.adsterraScriptHost || DEFAULT_ADSTERRA_HOST,
        adsterraBottomKey: publicConfig.adsterraBottomKey || DEFAULT_ADSTERRA_BOTTOM_KEY,
        adsterraSidebarKey: publicConfig.adsterraSidebarKey || DEFAULT_ADSTERRA_SIDEBAR_KEY,
        adsterraBottomWidth: publicConfig.adsterraBottomWidth || 728,
        adsterraBottomHeight: publicConfig.adsterraBottomHeight || 90,
        adsterraSidebarWidth: publicConfig.adsterraSidebarWidth || 300,
        adsterraSidebarHeight: publicConfig.adsterraSidebarHeight || 250,
      });
    }
  }, [publicConfig]);

  // Derived KPIs
  const kpis = useMemo(() => {
    const activeSubs = users.filter((u) => {
      if (u.subscriptionStatus !== 'active') return false;
      if (!u.expiresAt) return true;
      return u.expiresAt.toDate().getTime() > Date.now();
    }).length;
    const pendingReqs = requests.filter((r) => r.status === 'pending').length;
    const totalRevenue = requests
      .filter((r) => r.status === 'approved')
      .reduce((sum, r) => sum + (Number(r.amountInr) || 0), 0);
    const activePlans = plans.filter((p) => p.active).length;
    return {
      totalUsers: users.length,
      activeSubs,
      pendingReqs,
      totalRevenue,
      activePlans,
    };
  }, [users, requests, plans]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesStatus =
        userStatusFilter === 'all' || u.subscriptionStatus === userStatusFilter;
      const matchesQuery =
        !q ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.licenseKey.toLowerCase().includes(q) ||
        u.planName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [users, userSearch, userStatusFilter]);

  const filteredRequests = useMemo(() => {
    return requests.filter(
      (r) => reqFilter === 'all' || r.status === reqFilter
    );
  }, [requests, reqFilter]);

  const smsMatchResult = useMemo(() => {
    const trimmed = verifySmsText.trim();
    if (!trimmed) return null;
    const parsed = parsePaymentText(trimmed);
    const pending = requests.filter((r) => r.status === 'pending');

    const matches = pending
      .map((req) => {
        const reqCode = (req.verificationCode || '').toUpperCase();
        const reqRef = req.paymentRef.trim().toUpperCase();
        const codeMatched =
          parsed.codes.length > 0 &&
          (parsed.codes.includes(reqCode) || parsed.codes.includes(reqRef));
        const utrMatched =
          parsed.utrs.length > 0 && parsed.utrs.includes(reqRef);
        if (!codeMatched && !utrMatched) return null;
        const maxAmount =
          parsed.amounts.length > 0 ? Math.max(...parsed.amounts) : null;
        const amountVerified =
          maxAmount !== null ? maxAmount >= req.amountInr : null;
        return { req, codeMatched, utrMatched, maxAmount, amountVerified };
      })
      .filter((m): m is NonNullable<typeof m> => m !== null);

    return { parsed, matches };
  }, [verifySmsText, requests]);

  const formatDate = (ts?: { toDate: () => Date } | null) => {
    if (!ts) return '—';
    return ts.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  // Seed default plans + GPay Business UPI config (explicit user action only)
  const handleSeedStarterPlans = async () => {
    try {
      const batch = writeBatch(db);
      for (const plan of DEFAULT_STARTER_PLANS) {
        batch.set(doc(db, 'plans', plan.id), {
          ...plan,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast('success', 'Starter Plans (Free, ₹2 / 15-Day Pass, Pro Monthly, Studio Yearly) created!');
      await loadAllData();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'plans');
      } catch {
        showToast('error', 'Could not create starter plans.');
      }
    }
  };

  const handleQuickSetup15DayPlan = async () => {
    try {
      const batch = writeBatch(db);
      const fifteenDayPlan = DEFAULT_STARTER_PLANS.find((p) => p.id === 'pro_15days')!;
      batch.set(doc(db, 'plans', fifteenDayPlan.id), {
        ...fifteenDayPlan,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'appConfig', 'public'),
        {
          upiId: DEFAULT_UPI_ID,
          upiPayeeName: DEFAULT_UPI_PAYEE_NAME,
          supportWhatsApp: settingsForm.supportWhatsApp.trim() || DEFAULT_SUPPORT_WHATSAPP,
          announcement: settingsForm.announcement.trim(),
          adsEnabled: settingsForm.adsEnabled,
          adsensePublisherId: settingsForm.adsensePublisherId.trim(),
          adsenseBottomSlotId: settingsForm.adsenseBottomSlotId.trim(),
          adsenseSidebarSlotId: settingsForm.adsenseSidebarSlotId.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await batch.commit();
      showToast('success', `₹2 / 15-Day plan & GPay UPI (${DEFAULT_UPI_ID}) live ho gaye!`);
      await Promise.all([loadAllData(), refreshPublicConfig()]);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'plans/pro_15days');
      } catch {
        showToast('error', 'Quick setup save nahi ho saka.');
      }
    }
  };

  // Open User Subscription Editor
  const openEditUser = (u: UserAccount) => {
    setEditingUser(u);
    setEditStatus(u.subscriptionStatus === 'free' ? 'active' : u.subscriptionStatus);
    setEditPlanId(u.planId !== 'free' ? u.planId : plans.find((p) => p.priceInr > 0)?.id || 'free');
    setEditDaysToAdd(30);
    setEditLicenseKey(u.licenseKey || generateLicenseKey());
    setEditNotes(u.notes || '');
  };

  const handleSaveUserSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    const chosenPlan = plans.find((p) => p.id === editPlanId);
    const planName =
      editStatus === 'free'
        ? 'Free'
        : chosenPlan?.name || editingUser.planName || 'Pro';
    const planId = editStatus === 'free' ? 'free' : editPlanId || 'pro';

    let expiresAt: Timestamp | null = null;
    if (editStatus === 'active' && editDaysToAdd > 0) {
      const baseMs =
        editingUser.expiresAt &&
        editingUser.expiresAt.toDate().getTime() > Date.now()
          ? editingUser.expiresAt.toDate().getTime()
          : Date.now();
      expiresAt = Timestamp.fromDate(
        new Date(baseMs + editDaysToAdd * 24 * 60 * 60 * 1000)
      );
    } else if (editStatus === 'active' && editingUser.expiresAt) {
      expiresAt = Timestamp.fromDate(editingUser.expiresAt.toDate());
    }

    try {
      await updateDoc(doc(db, 'users', editingUser.uid), {
        subscriptionStatus: editStatus,
        planId,
        planName,
        expiresAt,
        licenseKey:
          editStatus === 'free' ? '' : editLicenseKey.trim().slice(0, 40),
        notes: editNotes.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      });
      setEditingUser(null);
      showToast('success', `Subscription updated for ${editingUser.email}`);
      await loadAllData();
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `users/${editingUser.uid}`
        );
      } catch {
        showToast('error', 'Failed to update user subscription.');
      }
    }
  };

  // Atomic Approve Request + Activate User Subscription
  const handleApproveRequest = async (req: SubscriptionRequest) => {
    const plan = plans.find((p) => p.id === req.planId);
    const durationDays = plan?.durationDays && plan.durationDays > 0 ? plan.durationDays : 30;
    const targetUser = users.find((u) => u.uid === req.userId);
    const baseMs =
      targetUser?.expiresAt &&
      targetUser.expiresAt.toDate().getTime() > Date.now()
        ? targetUser.expiresAt.toDate().getTime()
        : Date.now();
    const newExpiry = Timestamp.fromDate(
      new Date(baseMs + durationDays * 24 * 60 * 60 * 1000)
    );
    const licenseKey = targetUser?.licenseKey || generateLicenseKey();

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptionRequests', req.id), {
        status: 'approved',
        adminNote: `Activated (${durationDays} days)`,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', req.userId), {
        subscriptionStatus: 'active',
        planId: req.planId,
        planName: req.planName,
        expiresAt: newExpiry,
        licenseKey,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      showToast(
        'success',
        `Approved & activated ${req.planName} for ${req.userEmail}!`
      );
      await loadAllData();
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `subscriptionRequests/${req.id}`
        );
      } catch {
        showToast('error', 'Approval failed. Ensure user profile exists.');
      }
    }
  };

  const handleRejectRequest = async (req: SubscriptionRequest) => {
    try {
      await updateDoc(doc(db, 'subscriptionRequests', req.id), {
        status: 'rejected',
        adminNote: 'Payment reference could not be verified',
        updatedAt: serverTimestamp(),
      });
      showToast('success', `Marked request ${req.id} as rejected.`);
      await loadAllData();
    } catch (error) {
      try {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `subscriptionRequests/${req.id}`
        );
      } catch {
        showToast('error', 'Could not reject request.');
      }
    }
  };

  // Plan Create / Edit / Delete
  const openCreatePlan = () => {
    setEditingPlanId(null);
    setPlanName('');
    setPlanPrice('199');
    setPlanDays('30');
    setPlanMaxPrints('500');
    setPlanAdsFree(true);
    setPlanActive(true);
    setPlanFeaturesText(
      '100% Ad-free workspace\nUnlimited 300 DPI prints\nLicense key included'
    );
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: SubscriptionPlan) => {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setPlanPrice(String(plan.priceInr));
    setPlanDays(String(plan.durationDays));
    setPlanMaxPrints(String(plan.maxDailyPrints));
    setPlanAdsFree(plan.adsFree);
    setPlanActive(plan.active);
    setPlanFeaturesText(plan.features.join('\n'));
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingPlanId || makeSafeDocId('plan');
    const cleanName = planName.trim().slice(0, 80);
    if (!cleanName) return;

    const features = planFeaturesText
      .split('\n')
      .map((line) => line.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 10);

    const payload = {
      name: cleanName,
      priceInr: Math.max(0, Number(planPrice) || 0),
      durationDays: Math.max(0, Number(planDays) || 0),
      maxDailyPrints: Math.max(0, Number(planMaxPrints) || 0),
      adsFree: planAdsFree,
      active: planActive,
      features,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingPlanId) {
        await updateDoc(doc(db, 'plans', id), payload);
        showToast('success', `Plan "${cleanName}" updated.`);
      } else {
        await setDoc(doc(db, 'plans', id), {
          id,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('success', `Plan "${cleanName}" created.`);
      }
      setPlanModalOpen(false);
      await loadAllData();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `plans/${id}`);
      } catch {
        showToast('error', 'Failed to save plan.');
      }
    }
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      await deleteDoc(doc(db, 'plans', planId));
      showToast('success', 'Plan deleted.');
      await loadAllData();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, `plans/${planId}`);
      } catch {
        showToast('error', 'Could not delete plan.');
      }
    }
  };

  // Save Global Settings (/appConfig/public)
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'appConfig', 'public'), {
        upiId: settingsForm.upiId.trim().slice(0, 120),
        upiPayeeName: settingsForm.upiPayeeName.trim().slice(0, 100),
        supportWhatsApp: settingsForm.supportWhatsApp.trim().slice(0, 30),
        announcement: settingsForm.announcement.trim().slice(0, 300),
        adsEnabled: settingsForm.adsEnabled,
        adsensePublisherId: settingsForm.adsensePublisherId.trim().slice(0, 40),
        adsenseBottomSlotId: settingsForm.adsenseBottomSlotId.trim().slice(0, 40),
        adsenseSidebarSlotId: settingsForm.adsenseSidebarSlotId.trim().slice(0, 40),
        adsterraScriptHost: (settingsForm.adsterraScriptHost || DEFAULT_ADSTERRA_HOST).trim().slice(0, 100),
        adsterraBottomKey: (settingsForm.adsterraBottomKey || '').trim().slice(0, 64),
        adsterraSidebarKey: (settingsForm.adsterraSidebarKey || '').trim().slice(0, 64),
        adsterraBottomWidth: Math.min(1200, Math.max(50, Math.round(Number(settingsForm.adsterraBottomWidth) || 728))),
        adsterraBottomHeight: Math.min(1200, Math.max(50, Math.round(Number(settingsForm.adsterraBottomHeight) || 90))),
        adsterraSidebarWidth: Math.min(1200, Math.max(50, Math.round(Number(settingsForm.adsterraSidebarWidth) || 300))),
        adsterraSidebarHeight: Math.min(1200, Math.max(50, Math.round(Number(settingsForm.adsterraSidebarHeight) || 250))),
        updatedAt: serverTimestamp(),
      });
      await refreshPublicConfig();
      showToast('success', 'Global payment & ad settings saved to Firebase!');
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'appConfig/public');
      } catch {
        showToast('error', 'Failed to save settings.');
      }
    }
  };

  // ---------- AUTH / RBAC GATES ----------
  if (!authReady) {
    return (
      <div className="h-screen w-screen bg-slate-100 flex items-center justify-center">
        <div className="text-sm font-semibold text-slate-600 flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          <span>Connecting to Firebase Admin...</span>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="h-screen w-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-7 text-center space-y-5">
          <div className="flex justify-center">
            <VLogo size="xl" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Photo 4×6 Admin Panel
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage users, subscription plans, UPI payment requests, license keys, and ad settings — synced live with Firebase Firestore.
            </p>
          </div>
          {authError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl p-2.5">
              {authError}
            </div>
          )}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md cursor-pointer transition-colors"
            >
              Sign in with Google (Admin)
            </button>
            <button
              type="button"
              onClick={onBackToApp}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Photo 4×6 Studio</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Authorized Admin: <span className="font-mono">{INITIAL_ADMIN_EMAIL}</span>
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="h-screen w-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-3xl shadow-xl max-w-md w-full p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Admin Access Required
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Signed in as <strong className="font-mono">{firebaseUser.email}</strong>. Ye account Admin registry me nahi hai.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onBackToApp}
              className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
            >
              Return to Photo 4×6 Print
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer"
            >
              Sign out &amp; switch account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'users', label: 'Users & Licenses', icon: Users, badge: kpis.totalUsers },
    {
      id: 'requests',
      label: 'Upgrade Requests',
      icon: CreditCard,
      badge: kpis.pendingReqs > 0 ? kpis.pendingReqs : undefined,
    },
    { id: 'plans', label: 'Subscription Plans', icon: Package },
    { id: 'settings', label: 'Payment & Ads', icon: Settings2 },
    { id: 'netlify', label: 'Netlify Hosting', icon: Globe },
  ];

  const netlifyTomlSnippet = `[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200`;

  // ---------- MAIN ADMIN DASHBOARD ----------
  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3">
          <VLogo size="md" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-black text-sm text-slate-900 leading-none">
                Photo 4×6 — Admin Panel
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Firebase Live
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 font-mono leading-none">
              Project: {FIREBASE_PROJECT_ID}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAllData()}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={onBackToApp}
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open Studio</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            title="Logout"
            className="p-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-16 right-4 z-50 px-4 py-2.5 rounded-2xl shadow-lg text-xs font-bold flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-red-600 text-white'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertTriangle className="w-4 h-4" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Sidebar Nav */}
        <aside className="w-full md:w-56 bg-white border-b md:border-b-0 md:border-r border-slate-200 p-2.5 flex md:flex-col gap-1 overflow-x-auto shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.id === 'requests'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          <div className="hidden md:block mt-auto pt-3 border-t border-slate-100 px-2 text-[10px] text-slate-400">
            Admin: <div className="font-mono text-slate-600 truncate">{firebaseUser.email}</div>
          </div>
        </aside>

        {/* Main Panel Body */}
        <main className="flex-1 overflow-y-auto custom-scrollbar p-4 lg:p-6 space-y-5">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>Total Users</span>
                    <Users className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 mt-1.5">
                    {kpis.totalUsers}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>Active Subscriptions</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-black text-emerald-700 mt-1.5">
                    {kpis.activeSubs}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>Pending Requests</span>
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="text-2xl font-black text-amber-600 mt-1.5">
                    {kpis.pendingReqs}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                    <span>Approved Revenue</span>
                    <IndianRupee className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="text-2xl font-black text-slate-900 mt-1.5">
                    ₹{kpis.totalRevenue.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {plans.length === 0 ? (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-blue-950 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>Quick Setup: ₹2 / 15-Day GPay Business &amp; Plans</span>
                    </h3>
                    <p className="text-xs text-blue-900/80 mt-0.5">
                      1-click se <strong>₹2 / 15 Days</strong> plan + GPay Business UPI (<code className="font-mono font-bold">{DEFAULT_UPI_ID}</code>) save karein, ya sabhi starter plans create karein.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleQuickSetup15DayPlan()}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                    >
                      Save ₹2 / 15-Day + UPI
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSeedStarterPlans()}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
                    >
                      Create All Starter Plans
                    </button>
                  </div>
                </div>
              ) : (
                !plans.some((p) => p.id === 'pro_15days') && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-emerald-950">
                      <p className="font-bold">₹2 / 15-Day Plan &amp; GPay UPI Quick Publish</p>
                      <p className="text-emerald-800/80">
                        <code className="font-mono font-bold">{DEFAULT_UPI_ID}</code> ke sath ₹2 har 15 din ka plan 1-click me live karein.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleQuickSetup15DayPlan()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shrink-0"
                    >
                      Publish ₹2 / 15-Day Plan
                    </button>
                  </div>
                )
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm text-slate-900">
                    Pending Subscription Requests
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('requests')}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    View All Requests
                  </button>
                </div>
                {requests.filter((r) => r.status === 'pending').length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Abhi koi pending payment request nahi hai.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {requests
                      .filter((r) => r.status === 'pending')
                      .slice(0, 5)
                      .map((req) => (
                        <div
                          key={req.id}
                          className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="text-xs">
                            <p className="font-bold text-slate-900">
                              {req.userName} ({req.userEmail})
                            </p>
                            <p className="text-slate-600 font-mono text-[11px]">
                              {req.planName} • ₹{req.amountInr} • UTR: {req.paymentRef}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleApproveRequest(req)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve &amp; Activate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRejectRequest(req)}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-red-50 border border-slate-300 text-red-600 text-xs font-semibold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: USERS & LICENSES */}
          {activeTab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, or license key..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <select
                  value={userStatusFilter}
                  onChange={(e) =>
                    setUserStatusFilter(e.target.value as 'all' | SubscriptionStatus)
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="free">Free</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Expiry</th>
                      <th className="px-4 py-3">License Key</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          No matching users found.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">
                              {u.displayName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {u.email}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                u.subscriptionStatus === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : u.subscriptionStatus === 'suspended'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {u.subscriptionStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {u.planName}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {formatDate(u.expiresAt)}
                          </td>
                          <td className="px-4 py-3">
                            {u.licenseKey ? (
                              <button
                                type="button"
                                onClick={() => void copyText(u.licenseKey, u.uid)}
                                className="font-mono text-[11px] bg-blue-50 text-blue-800 px-2 py-0.5 rounded border border-blue-200 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === u.uid ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{u.licenseKey}</span>
                              </button>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEditUser(u)}
                              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Manage Plan
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: REQUESTS */}
          {activeTab === 'requests' && (
            <div className="space-y-4">
              {/* Auto-Match & Verify from GPay / Bank SMS Text */}
              <div className="bg-gradient-to-r from-indigo-50 via-blue-50 to-emerald-50 border border-indigo-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="font-bold text-sm text-indigo-950 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>Auto-Verify from GPay / Bank SMS Text</span>
                    </h2>
                    <p className="text-[11px] text-indigo-900/80 mt-0.5">
                      Apne GPay Business notification ya Bank SMS ka poora text yahan paste karein — system automatically <strong>Unique Code (<code className="font-mono">P4X6-XXXXXX</code>)</strong>, <strong>12-digit UTR</strong>, aur <strong>₹ Amount</strong> match karke 1-click approval dikha dega!
                    </p>
                  </div>
                  {verifySmsText && (
                    <button
                      type="button"
                      onClick={() => setVerifySmsText('')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:text-slate-900 text-[11px] font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <textarea
                  rows={2}
                  maxLength={4000}
                  value={verifySmsText}
                  onChange={(e) => setVerifySmsText(e.target.value)}
                  placeholder='Example: Received ₹2.00 from Rahul via GPay. Note: P4X6-7K9M2Q. UPI Ref: 436512345678'
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />

                {smsMatchResult && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="font-bold text-slate-600">Detected:</span>
                      {smsMatchResult.parsed.codes.length > 0 ? (
                        smsMatchResult.parsed.codes.map((c) => (
                          <span
                            key={c}
                            className="px-2 py-0.5 rounded-full bg-indigo-600 text-white font-mono font-bold"
                          >
                            Code: {c}
                          </span>
                        ))
                      ) : null}
                      {smsMatchResult.parsed.utrs.map((u) => (
                        <span
                          key={u}
                          className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-mono font-bold"
                        >
                          UTR: {u}
                        </span>
                      ))}
                      {smsMatchResult.parsed.amounts.map((a, idx) => (
                        <span
                          key={`${a}-${idx}`}
                          className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-mono font-bold"
                        >
                          ₹{a}
                        </span>
                      ))}
                      {smsMatchResult.parsed.codes.length === 0 &&
                        smsMatchResult.parsed.utrs.length === 0 &&
                        smsMatchResult.parsed.amounts.length === 0 && (
                          <span className="text-slate-500">
                            Koi P4X6 code, 12-digit UTR, ya ₹ amount nahi mila.
                          </span>
                        )}
                    </div>

                    {smsMatchResult.matches.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                        Is text se koi pending request match nahi hui. Check karein ki user ne request submit ki ho aur code/UTR sahi ho.
                      </div>
                    ) : (
                      smsMatchResult.matches.map(
                        ({ req, codeMatched, utrMatched, maxAmount, amountVerified }) => (
                          <div
                            key={req.id}
                            className={`p-3 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              amountVerified === false
                                ? 'bg-red-50 border-red-300'
                                : 'bg-emerald-50 border-emerald-400'
                            }`}
                          >
                            <div className="text-xs space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`font-black ${
                                    amountVerified === false
                                      ? 'text-red-700'
                                      : 'text-emerald-800'
                                  }`}
                                >
                                  {amountVerified === false
                                    ? `⚠️ Amount Mismatch! Received ₹${maxAmount}, Expected ₹${req.amountInr}`
                                    : amountVerified === true
                                      ? `✅ Exact Match & ₹${maxAmount} Verified!`
                                      : '✅ Exact Code / UTR Match Found!'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">
                                  {codeMatched ? 'Code Match' : ''}
                                  {codeMatched && utrMatched ? ' + ' : ''}
                                  {utrMatched ? 'UTR Match' : ''}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700 font-mono">
                                {req.userName} ({req.userEmail}) • {req.planName} (₹{req.amountInr})
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void handleApproveRequest(req);
                                setVerifySmsText('');
                              }}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer shrink-0"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Approve &amp; Activate Pro</span>
                            </button>
                          </div>
                        )
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
                  <h2 className="font-bold text-sm text-slate-900">
                    Subscription Payment Requests
                  </h2>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    {(['pending', 'approved', 'rejected', 'all'] as const).map(
                      (f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setReqFilter(f)}
                          className={`px-3 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                            reqFilter === f
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600'
                          }`}
                        >
                          {f}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {filteredRequests.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      No {reqFilter === 'all' ? '' : reqFilter} requests found.
                    </div>
                  ) : (
                    filteredRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 text-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900">
                              {req.userName}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                req.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : req.status === 'rejected'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {req.status}
                            </span>
                            {req.verificationCode && (
                              <button
                                type="button"
                                onClick={() =>
                                  void copyText(req.verificationCode!, `code-${req.id}`)
                                }
                                className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === `code-${req.id}` ? (
                                  <Check className="w-2.5 h-2.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-2.5 h-2.5" />
                                )}
                                <span>{req.verificationCode}</span>
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {req.userEmail} • {req.planName} (₹{req.amountInr}) •
                            UTR: <strong className="text-slate-800">{req.paymentRef}</strong>
                          </p>
                          <p className="text-[10px] text-slate-400">
                            Submitted: {formatDate(req.createdAt)}
                            {req.adminNote ? ` • Note: ${req.adminNote}` : ''}
                          </p>
                        </div>

                        {req.status === 'pending' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleApproveRequest(req)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRejectRequest(req)}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-slate-300 text-red-600 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PLANS */}
          {activeTab === 'plans' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-slate-900">
                  Subscription Plans Catalog
                </h2>
                <div className="flex items-center gap-2">
                  {plans.length === 0 && (
                    <button
                      type="button"
                      onClick={() => void handleSeedStarterPlans()}
                      className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs cursor-pointer"
                    >
                      Load Starter Plans
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openCreatePlan}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Plan</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-sm text-slate-900">
                          {plan.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            plan.active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {plan.active ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-2xl font-black text-slate-900">
                          ₹{plan.priceInr}
                        </span>
                        <span className="text-xs text-slate-500">
                          / {plan.durationDays > 0 ? `${plan.durationDays} days` : 'Free'}
                        </span>
                      </div>
                      <div className="mt-2 text-[11px] text-slate-600 flex items-center gap-2">
                        <span>{plan.adsFree ? '✓ Ad-Free' : '• With Ads'}</span>
                        <span>• {plan.maxDailyPrints}/day</span>
                      </div>
                      <ul className="mt-3 space-y-1 text-[11px] text-slate-600">
                        {plan.features.map((f, idx) => (
                          <li key={idx}>• {f}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditPlan(plan)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePlan(plan.id)}
                        className="p-1.5 rounded-lg bg-white hover:bg-red-50 border border-slate-200 text-red-600 cursor-pointer"
                        title="Delete Plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: PAYMENT & AD SETTINGS */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-slate-200 rounded-2xl p-5 max-w-2xl space-y-4 text-xs"
            >
              <div>
                <h2 className="font-bold text-sm text-slate-900">
                  Global Payment &amp; AdSense Settings
                </h2>
                <p className="text-[11px] text-slate-500">
                  Ye settings Firestore <code className="font-mono">appConfig/public</code> me save hoti hain aur sabhi users ko dikhti hain.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    UPI ID (Payment Receive karne ke liye)
                  </label>
                  <input
                    type="text"
                    placeholder="yourname@okaxis"
                    value={settingsForm.upiId}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, upiId: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Payee Name
                  </label>
                  <input
                    type="text"
                    placeholder="Photo 4x6 Print"
                    value={settingsForm.upiPayeeName}
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        upiPayeeName: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-1">
                <p className="font-bold">UPI AutoPay (₹2 / 15 Days) Limitation Notice</p>
                <p>
                  Static GPay Business UPI ID (<code className="font-mono font-bold">{DEFAULT_UPI_ID}</code>) se <strong>QR scan aur GPay instant payment</strong> seedhe chalta hai, aur user ko har 15 din me renewal dikhega. Lekin <strong>automatic bank debit (UPI AutoPay mandate)</strong> bina backend payment gateway (<strong>Razorpay Subscriptions / Cashfree / PhonePe Autopay</strong>) ke direct browser se nahi chal sakta.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Support WhatsApp Number
                  </label>
                  <input
                    type="text"
                    placeholder="+91 6352475937"
                    value={settingsForm.supportWhatsApp}
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        supportWhatsApp: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Global Announcement (optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Festive Offer: 30% off Yearly!"
                    value={settingsForm.announcement}
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        announcement: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 space-y-3">
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.adsEnabled}
                    onChange={(e) =>
                      setSettingsForm((p) => ({
                        ...p,
                        adsEnabled: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                  />
                  <span>Enable Global Ads for Free Users (Subscribers remain Ad-Free)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      AdSense Client ID
                    </label>
                    <input
                      type="text"
                      placeholder="ca-pub-..."
                      value={settingsForm.adsensePublisherId}
                      onChange={(e) =>
                        setSettingsForm((p) => ({
                          ...p,
                          adsensePublisherId: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Bottom Slot ID
                    </label>
                    <input
                      type="text"
                      value={settingsForm.adsenseBottomSlotId}
                      onChange={(e) =>
                        setSettingsForm((p) => ({
                          ...p,
                          adsenseBottomSlotId: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sidebar Slot ID
                    </label>
                    <input
                      type="text"
                      value={settingsForm.adsenseSidebarSlotId}
                      onChange={(e) =>
                        setSettingsForm((p) => ({
                          ...p,
                          adsenseSidebarSlotId: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                </div>

                {/* Adsterra Global Banner Ads */}
                <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3 mt-3">
                  <div>
                    <h4 className="font-bold text-amber-950 text-xs">
                      Adsterra Banner Ads (Instant Approval — Global Free Users)
                    </h4>
                    <p className="text-[11px] text-amber-900/80 mt-0.5">
                      Adsterra dashboard se apna <strong>728×90</strong> aur{' '}
                      <strong>300×250</strong> Banner <code>&lt;script&gt;</code> code
                      neeche paste karein. Save karte hi sabhi free users ko live banner
                      ads dikhne lagenge (Pro subscribers ad-free rahenge).
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Paste Bottom 728×90 Code (Auto-Extract)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Adsterra 728×90 <script> paste karein..."
                        onChange={(e) => {
                          const p = parseAdsterraSnippet(e.target.value);
                          if (p.key) {
                            setSettingsForm((prev) => ({
                              ...prev,
                              adsterraScriptHost: p.host || prev.adsterraScriptHost,
                              adsterraBottomKey: p.key!,
                              adsterraBottomWidth: p.width || prev.adsterraBottomWidth || 728,
                              adsterraBottomHeight: p.height || prev.adsterraBottomHeight || 90,
                            }));
                            showToast('success', 'Bottom Adsterra key extracted!');
                          }
                        }}
                        className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white font-mono text-[10px]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Paste Sidebar 300×250 Code (Auto-Extract)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Adsterra 300×250 <script> paste karein..."
                        onChange={(e) => {
                          const p = parseAdsterraSnippet(e.target.value);
                          if (p.key) {
                            setSettingsForm((prev) => ({
                              ...prev,
                              adsterraScriptHost: p.host || prev.adsterraScriptHost,
                              adsterraSidebarKey: p.key!,
                              adsterraSidebarWidth: p.width || prev.adsterraSidebarWidth || 300,
                              adsterraSidebarHeight: p.height || prev.adsterraSidebarHeight || 250,
                            }));
                            showToast('success', 'Sidebar Adsterra key extracted!');
                          }
                        }}
                        className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white font-mono text-[10px]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Adsterra Script Host
                      </label>
                      <input
                        type="text"
                        placeholder={DEFAULT_ADSTERRA_HOST}
                        value={settingsForm.adsterraScriptHost || ''}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            adsterraScriptHost: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Bottom Key ({settingsForm.adsterraBottomWidth || 728}×{settingsForm.adsterraBottomHeight || 90})
                      </label>
                      <input
                        type="text"
                        placeholder="32-char hex key"
                        value={settingsForm.adsterraBottomKey || ''}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            adsterraBottomKey: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Sidebar Key ({settingsForm.adsterraSidebarWidth || 300}×{settingsForm.adsterraSidebarHeight || 250})
                      </label>
                      <input
                        type="text"
                        placeholder="32-char hex key"
                        value={settingsForm.adsterraSidebarKey || ''}
                        onChange={(e) =>
                          setSettingsForm((p) => ({
                            ...p,
                            adsterraSidebarKey: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer shadow-xs"
              >
                Save Global Settings
              </button>
            </form>
          )}

          {/* TAB 6: NETLIFY HOSTING GUIDE */}
          {activeTab === 'netlify' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 max-w-2xl space-y-4 text-xs">
              <div>
                <h2 className="font-bold text-sm text-slate-900">
                  Netlify Hosting Setup (Already Configured)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Project root me <code className="font-mono bg-slate-100 px-1 rounded">netlify.toml</code> already add kar diya gaya hai taaki <code className="font-mono">/</code> aur <code className="font-mono">/admin</code> dono routes Netlify par bina 404 ke chalein.
                </p>
              </div>

              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                <div className="space-y-0.5">
                  <h3 className="font-bold text-sm text-emerald-950">
                    Ready-to-Upload Netlify ZIP Packages
                  </h3>
                  <p className="text-[11px] text-emerald-900/80">
                    <strong>Netlify Drop</strong> ke liye <strong>Static ZIP</strong> use karein (bina build ke seedha live). Agar <strong>GitHub</strong> par push karke Netlify build chalana hai to <strong>Full Source ZIP</strong> (with <code className="font-mono">package.json</code>) download karein.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="/photo-4x6-admin-netlify.zip"
                    download="photo-4x6-admin-netlify.zip"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Static Drop ZIP (No Build Needed)</span>
                  </a>
                  <a
                    href="/photo-4x6-admin-source-netlify.zip"
                    download="photo-4x6-admin-source-netlify.zip"
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Full Source ZIP (For GitHub)</span>
                  </a>
                </div>
              </div>

              <div className="bg-slate-950 text-emerald-400 rounded-2xl p-4 font-mono text-[11px] relative">
                <button
                  type="button"
                  onClick={() => void copyText(netlifyTomlSnippet, 'netlify-toml')}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === 'netlify-toml' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>Copy</span>
                </button>
                <pre className="whitespace-pre-wrap">{netlifyTomlSnippet}</pre>
              </div>

              <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <h3 className="font-bold text-slate-900">Deploy Checklist:</h3>
                <ol className="list-decimal pl-5 space-y-1.5 text-slate-700">
                  <li>
                    Project ko GitHub par push karein ya <code className="font-mono">npm run build</code> run karke <code className="font-mono">dist/</code> folder ko Netlify par upload karein.
                  </li>
                  <li>
                    Netlify Build Command: <code className="font-mono font-bold">npm run build</code> | Publish Directory: <code className="font-mono font-bold">dist</code>
                  </li>
                  <li>
                    Deploy ke baad <strong>Firebase Console → Authentication → Settings → Authorized domains</strong> me apna Netlify domain (e.g. <code className="font-mono">your-site.netlify.app</code>) add karein taaki Google Sign-In chale.
                  </li>
                  <li>
                    Live site par <code className="font-mono">https://your-site.netlify.app/admin</code> kholkar apna Admin Panel use karein.
                  </li>
                </ol>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* USER SUBSCRIPTION EDITOR MODAL */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setEditingUser(null)}
        >
          <form
            onSubmit={handleSaveUserSubscription}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Manage Subscription
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {editingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as SubscriptionStatus)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="active">Active</option>
                    <option value="free">Free</option>
                    <option value="expired">Expired</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Plan
                  </label>
                  <select
                    value={editPlanId}
                    onChange={(e) => setEditPlanId(e.target.value)}
                    disabled={editStatus === 'free'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold disabled:opacity-50"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (₹{p.priceInr})
                      </option>
                    ))}
                    {plans.length === 0 && (
                      <option value="pro_monthly">Pro Monthly</option>
                    )}
                  </select>
                </div>
              </div>

              {editStatus === 'active' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Extend Validity (Days)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[15, 30, 90, 365].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setEditDaysToAdd(days)}
                        className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                          editDaysToAdd === days
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        +{days}d
                      </button>
                    ))}
                    <input
                      type="number"
                      min={0}
                      max={3650}
                      value={editDaysToAdd}
                      onChange={(e) => setEditDaysToAdd(Number(e.target.value) || 0)}
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-center ml-auto"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  License Key
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={editLicenseKey}
                    onChange={(e) => setEditLicenseKey(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setEditLicenseKey(generateLicenseKey())}
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Admin Notes
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  placeholder="Optional payment or customer note..."
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                Save Subscription
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PLAN EDITOR MODAL */}
      {planModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setPlanModalOpen(false)}
        >
          <form
            onSubmit={handleSavePlan}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                {editingPlanId ? 'Edit Subscription Plan' : 'New Subscription Plan'}
              </h3>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Plan Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="Pro Monthly"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planPrice}
                    onChange={(e) => setPlanPrice(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Days
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planDays}
                    onChange={(e) => setPlanDays(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Prints/Day
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={planMaxPrints}
                    onChange={(e) => setPlanMaxPrints(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planAdsFree}
                    onChange={(e) => setPlanAdsFree(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Ad-Free</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={planActive}
                    onChange={(e) => setPlanActive(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600"
                  />
                  <span>Visible to Users</span>
                </label>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Features (1 per line, max 10)
                </label>
                <textarea
                  rows={4}
                  value={planFeaturesText}
                  onChange={(e) => setPlanFeaturesText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                Save Plan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

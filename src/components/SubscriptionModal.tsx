import React, { useEffect, useState, useCallback } from 'react';
import {
  collection,
  getDocs,
  query,
  where,
  limit,
  doc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  X,
  Crown,
  CheckCircle2,
  Copy,
  Check,
  LogOut,
  Clock,
  AlertTriangle,
  ShieldCheck,
  Send,
  Sparkles,
  ExternalLink,
  Smartphone,
  QrCode,
  Info,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  db,
  OperationType,
  handleFirestoreError,
  makeSafeDocId,
} from '../lib/firebase';
import {
  DEFAULT_UPI_ID,
  DEFAULT_UPI_PAYEE_NAME,
  buildUpiPayLink,
  generatePaymentVerificationCode,
} from '../utils/upi';
import { useAuth } from '../contexts/AuthContext';
import { SubscriptionPlan, SubscriptionRequest } from '../types';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAdmin: () => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  onOpenAdmin,
}) => {
  const {
    firebaseUser,
    account,
    publicConfig,
    isAdmin,
    isSubscriptionActive,
    authError,
    signInWithGoogle,
    logout,
  } = useAuth();

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [myRequests, setMyRequests] = useState<SubscriptionRequest[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [paymentRef, setPaymentRef] = useState('');
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [verificationCode, setVerificationCode] = useState<string>(() =>
    generatePaymentVerificationCode()
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const loadData = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const plansQ = query(
        collection(db, 'plans'),
        where('active', '==', true),
        limit(20)
      );
      const snap = await getDocs(plansQ);
      const loadedPlans = snap.docs
        .map((d) => d.data() as SubscriptionPlan)
        .sort((a, b) => a.priceInr - b.priceInr);
      setPlans(loadedPlans);
      if (loadedPlans.length > 0 && !selectedPlanId) {
        const firstPaid = loadedPlans.find((p) => p.priceInr > 0) || loadedPlans[0];
        setSelectedPlanId(firstPaid.id);
      }
    } catch (err) {
      console.error('Failed to load plans:', err);
    } finally {
      setLoadingPlans(false);
    }

    if (firebaseUser) {
      try {
        const reqQ = query(
          collection(db, 'subscriptionRequests'),
          where('userId', '==', firebaseUser.uid),
          limit(20)
        );
        const reqSnap = await getDocs(reqQ);
        const loadedReqs = reqSnap.docs
          .map((d) => d.data() as SubscriptionRequest)
          .sort((a, b) => {
            const ta = a.createdAt?.toDate().getTime() || 0;
            const tb = b.createdAt?.toDate().getTime() || 0;
            return tb - ta;
          });
        setMyRequests(loadedReqs);
      } catch (err) {
        console.error('Failed to load user requests:', err);
      }
    } else {
      setMyRequests([]);
    }
  }, [firebaseUser, selectedPlanId]);

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
      setVerificationCode(generatePaymentVerificationCode());
      void loadData();
    }
  }, [isOpen, loadData]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || null;
  const activeUpiId = publicConfig?.upiId?.trim() || DEFAULT_UPI_ID;
  const activePayeeName =
    publicConfig?.upiPayeeName?.trim() || DEFAULT_UPI_PAYEE_NAME;

  const upiPayLink =
    selectedPlan && selectedPlan.priceInr > 0
      ? buildUpiPayLink({
          upiId: activeUpiId,
          payeeName: activePayeeName,
          amountInr: selectedPlan.priceInr,
          note: `${verificationCode} Photo4x6 ${selectedPlan.name}`.slice(0, 80),
        })
      : '';

  useEffect(() => {
    let cancelled = false;
    if (!isOpen || !upiPayLink) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(upiPayLink, {
      width: 196,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, upiPayLink]);

  if (!isOpen) return null;

  const handleCopyLicense = async () => {
    if (!account?.licenseKey) return;
    try {
      await navigator.clipboard.writeText(account.licenseKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(activeUpiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(verificationCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!firebaseUser || !firebaseUser.email) {
      setFeedback({ type: 'error', text: 'Pehle Google se sign in karein.' });
      return;
    }
    if (!selectedPlan) {
      setFeedback({ type: 'error', text: 'Koi subscription plan select karein.' });
      return;
    }
    const cleanRef = paymentRef.trim();
    if (cleanRef.length < 3 || cleanRef.length > 120) {
      setFeedback({
        type: 'error',
        text: 'Valid UPI UTR / Payment Reference ID dalein (3–120 characters).',
      });
      return;
    }

    setSubmitting(true);
    const requestId = makeSafeDocId('req');
    const path = `subscriptionRequests/${requestId}`;
    try {
      const safeName = (
        account?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email.split('@')[0] ||
        'User'
      )
        .trim()
        .slice(0, 100);

      await setDoc(doc(db, 'subscriptionRequests', requestId), {
        id: requestId,
        userId: firebaseUser.uid,
        userEmail: firebaseUser.email,
        userName: safeName,
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        amountInr: selectedPlan.priceInr,
        paymentRef: cleanRef,
        verificationCode,
        status: 'pending',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const submittedCode = verificationCode;
      setPaymentRef('');
      setVerificationCode(generatePaymentVerificationCode());
      setFeedback({
        type: 'success',
        text: `Request submit ho gayi! Unique Payment Code: ${submittedCode} — Admin GPay SMS/notification match karke turant activate karega.`,
      });
      await loadData();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch {
        setFeedback({
          type: 'error',
          text: 'Request submit nahi ho saki. Dobara koshish karein.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (ts?: { toDate: () => Date } | null) => {
    if (!ts) return '—';
    return ts.toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-xs print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden text-xs text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">
                Photo 4×6 Pro — Subscription & Account
              </h3>
              <p className="text-[11px] text-blue-200">
                Manage your license key, upgrade plans, and ad-free access
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Open Admin Panel</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar space-y-5">
          {/* Account & Status Card */}
          {!firebaseUser ? (
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-sm text-blue-950">
                  Google se Sign In karein
                </h4>
                <p className="text-[11px] text-blue-900/80 mt-0.5">
                  Subscription lene, license key dekhne, ya Admin Panel access karne ke liye apna Google account login karein.
                </p>
                {authError && (
                  <p className="text-[11px] text-red-600 mt-1.5 font-medium">
                    {authError}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm cursor-pointer shrink-0"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={firebaseUser.displayName || 'User'}
                    className="w-11 h-11 rounded-2xl border border-slate-300 object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-sm">
                    {(firebaseUser.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-sm text-slate-900 truncate">
                      {account?.displayName || firebaseUser.displayName || 'User'}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        isSubscriptionActive
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : account?.subscriptionStatus === 'suspended'
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isAdmin
                        ? 'Admin (Pro Unlocked)'
                        : isSubscriptionActive
                          ? `${account?.planName || 'Pro'} Active`
                          : account?.subscriptionStatus || 'Free'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {firebaseUser.email}
                    {account?.expiresAt
                      ? ` • Valid till ${formatDate(account.expiresAt)}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {account?.licenseKey && (
                  <button
                    type="button"
                    onClick={() => void handleCopyLicense()}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 font-mono font-bold text-[11px] text-blue-800 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{account.licenseKey}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sign out"
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 border border-slate-300 text-slate-700 hover:text-red-600 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}

          {/* Available Plans */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Subscription Plans</span>
              </h4>
              {publicConfig?.supportWhatsApp && (
                <a
                  href={`https://wa.me/${publicConfig.supportWhatsApp.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <span>Support WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {loadingPlans ? (
              <div className="py-8 text-center text-slate-400">
                Loading plans from Firebase...
              </div>
            ) : plans.length === 0 ? (
              <div className="p-5 bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-center text-slate-500">
                Abhi koi active plan publish nahi hua hai. Admin Panel se plans add karein.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {plans.map((plan) => {
                  const isSelected = selectedPlanId === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between cursor-pointer ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/60 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-sm text-slate-900">
                            {plan.name}
                          </span>
                          {plan.adsFree && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                              No Ads
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-baseline gap-1">
                          <span className="text-2xl font-black text-slate-900">
                            ₹{plan.priceInr}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            / {plan.durationDays > 0 ? `${plan.durationDays} days` : 'Free'}
                          </span>
                        </div>
                        <ul className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                          {plan.features.map((feat, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-200/70 text-[10px] font-bold text-blue-700">
                        {isSelected ? 'Selected Plan' : 'Select Plan'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment Request Form */}
          {firebaseUser && selectedPlan && selectedPlan.priceInr > 0 && (
            <form
              onSubmit={handleSubmitRequest}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4"
            >
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {/* Offline Client-side UPI QR */}
                <div className="bg-white border border-slate-200 rounded-2xl p-2.5 flex flex-col items-center shrink-0 mx-auto sm:mx-0 shadow-xs">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`UPI QR for ₹${selectedPlan.priceInr}`}
                      className="w-32 h-32 rounded-lg"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                      <QrCode className="w-8 h-8" />
                    </div>
                  )}
                  <span className="mt-1.5 text-[10px] font-bold text-slate-700">
                    Scan with GPay / PhonePe
                  </span>
                  <span className="text-[10px] font-mono text-emerald-700 font-bold">
                    ₹{selectedPlan.priceInr} • {selectedPlan.durationDays > 0 ? `${selectedPlan.durationDays} days` : 'One-time'}
                  </span>
                </div>

                {/* Details + UPI Deep Link + Copy */}
                <div className="flex-1 min-w-0 space-y-2.5 w-full">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">
                      Upgrade to {selectedPlan.name} — ₹{selectedPlan.priceInr}
                    </h4>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      GPay Business QR scan karein ya neeche button se seedhe payment karke 12-digit UTR / Reference ID submit karein.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyUpi()}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 font-mono text-[11px] font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedUpi ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                      )}
                      <span>{activeUpiId}</span>
                    </button>

                    {upiPayLink && (
                      <a
                        href={upiPayLink}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Pay ₹{selectedPlan.priceInr} via GPay / UPI</span>
                      </a>
                    )}
                  </div>

                  {/* Unique Verification Text Embedded in Payment Note */}
                  <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        Unique Payment Verification Text (Auto-attached in QR)
                      </p>
                      <p className="text-[10px] text-indigo-900/80">
                        Pay karte waqt ye text GPay payment note me automatically jud jayega — fast verification ke liye!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-300 font-mono text-xs font-black text-indigo-900 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-indigo-600" />
                      )}
                      <span>{verificationCode}</span>
                    </button>
                  </div>

                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-[10px] text-amber-900 flex items-start gap-2">
                    <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Auto-Verify Note:</strong> QR/button se pay karke apna 12-digit UTR (ya code <code className="font-mono font-bold">{verificationCode}</code>) submit karein. Admin GPay Business notification text paste karke 1-click me exact code + ₹{selectedPlan.priceInr} verify kar deta hai.
                    </span>
                  </div>
                </div>
              </div>

              {feedback && (
                <div
                  className={`p-2.5 rounded-xl text-[11px] font-semibold flex items-center gap-2 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Enter UPI UTR / Transaction Reference ID"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Submitting...' : 'Submit Upgrade Request'}</span>
                </button>
              </div>
            </form>
          )}

          {/* User's Recent Requests */}
          {firebaseUser && myRequests.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-bold text-slate-900 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>Your Upgrade Requests</span>
              </h4>
              <div className="space-y-1.5">
                {myRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        {req.planName} — ₹{req.amountInr}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500 truncate">
                        Ref: {req.paymentRef} • {formatDate(req.createdAt)}
                        {req.adminNote ? ` • Note: ${req.adminNote}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                        req.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Secured by Firebase Auth & Cloud Firestore
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

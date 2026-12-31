import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  INITIAL_ADMIN_EMAIL,
  OperationType,
  handleFirestoreError,
  isOfflineFirestoreError,
} from '../lib/firebase';
import { AppPublicConfig, UserAccount } from '../types';

const OFFLINE_PASS_KEY = 'photo4x6_offline_pass_v1';
const MAX_OFFLINE_MS = 15 * 24 * 60 * 60 * 1000;

interface OfflineProPass {
  active: true;
  uid: string;
  email: string;
  planName: string;
  expiresAtMs: number;
  verifiedAtMs: number;
}

declare global {
  interface Window {
    electronAPI?: {
      isDesktop?: boolean;
      openExternal?: (url: string) => Promise<{ ok: boolean }>;
      getRuntimeInfo?: () => Promise<Record<string, unknown>>;
      setOfflineProPass?: (pass: OfflineProPass | null) => Promise<{ ok: boolean }>;
      retryOnline?: () => Promise<{ ok: boolean }>;
    };
  }
}

function readValidOfflinePass(): OfflineProPass | null {
  try {
    const raw = localStorage.getItem(OFFLINE_PASS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineProPass>;
    if (!parsed || parsed.active !== true) return null;
    const now = Date.now();
    const expiresAtMs = Number(parsed.expiresAtMs);
    const verifiedAtMs = Number(parsed.verifiedAtMs);
    if (!Number.isFinite(expiresAtMs) || !Number.isFinite(verifiedAtMs)) {
      return null;
    }
    if (expiresAtMs <= now) return null;
    if (verifiedAtMs > now + 5 * 60 * 1000) return null;
    if (now - verifiedAtMs > MAX_OFFLINE_MS) return null;
    return {
      active: true,
      uid: String(parsed.uid || ''),
      email: String(parsed.email || ''),
      planName: String(parsed.planName || 'Pro'),
      expiresAtMs,
      verifiedAtMs,
    };
  } catch {
    return null;
  }
}

function persistOfflinePass(pass: OfflineProPass | null): void {
  try {
    if (pass) {
      localStorage.setItem(OFFLINE_PASS_KEY, JSON.stringify(pass));
    } else {
      localStorage.removeItem(OFFLINE_PASS_KEY);
    }
  } catch {
    // ignore storage errors
  }
  try {
    void window.electronAPI?.setOfflineProPass?.(pass);
  } catch {
    // ignore IPC errors outside Electron
  }
}

interface AuthContextValue {
  firebaseUser: User | null;
  account: UserAccount | null;
  publicConfig: AppPublicConfig | null;
  authReady: boolean;
  isAdmin: boolean;
  isOnline: boolean;
  isSubscriptionActive: boolean;
  isOfflineProAllowed: boolean;
  offlinePassPlanName: string | null;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  refreshPublicConfig: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [publicConfig, setPublicConfig] = useState<AppPublicConfig | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cachedOfflinePass, setCachedOfflinePass] = useState<OfflineProPass | null>(() =>
    readValidOfflinePass()
  );

  // Track browser online / offline connectivity live
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setCachedOfflinePass(readValidOfflinePass());
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isBootstrappedAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === INITIAL_ADMIN_EMAIL.toLowerCase()
  );
  const isAdmin = isBootstrappedAdmin || isAdminDoc;

  const isLiveSubscriptionActive = useMemo(() => {
    if (isAdmin) return true;
    if (!account) return false;
    if (account.subscriptionStatus !== 'active') return false;
    if (!account.expiresAt) return true;
    return account.expiresAt.toDate().getTime() > Date.now();
  }, [account, isAdmin]);

  // Sync cached Offline Pro Pass whenever server state resolves online.
  // Never wipe the pass while offline so active Pro subscribers keep offline printing.
  useEffect(() => {
    if (!isOnline || !authReady) return;

    if (firebaseUser && isLiveSubscriptionActive) {
      const expiresAtMs = isAdmin
        ? Date.now() + MAX_OFFLINE_MS
        : account?.expiresAt
          ? Math.min(account.expiresAt.toDate().getTime(), Date.now() + MAX_OFFLINE_MS)
          : Date.now() + MAX_OFFLINE_MS;
      const nextPass: OfflineProPass = {
        active: true,
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        planName: isAdmin ? 'Admin Pro' : account?.planName || 'Pro Pass',
        expiresAtMs,
        verifiedAtMs: Date.now(),
      };
      persistOfflinePass(nextPass);
      setCachedOfflinePass(nextPass);
    } else if (firebaseUser === null || account !== null) {
      // Server confirmed user is signed out OR has no active subscription
      persistOfflinePass(null);
      setCachedOfflinePass(null);
    }
  }, [isOnline, authReady, firebaseUser, account, isAdmin, isLiveSubscriptionActive]);

  const isOfflineProAllowed = useMemo(() => {
    if (isLiveSubscriptionActive) return true;
    if (!cachedOfflinePass) return false;
    const now = Date.now();
    return (
      cachedOfflinePass.expiresAtMs > now &&
      cachedOfflinePass.verifiedAtMs <= now + 5 * 60 * 1000 &&
      now - cachedOfflinePass.verifiedAtMs <= MAX_OFFLINE_MS
    );
  }, [isLiveSubscriptionActive, cachedOfflinePass]);

  const isSubscriptionActive = isLiveSubscriptionActive || (!isOnline && isOfflineProAllowed);

  const loadPublicConfig = useCallback(async () => {
    const path = 'appConfig';
    try {
      const snap = await getDoc(doc(db, path, 'public'));
      if (snap.exists()) {
        setPublicConfig(snap.data() as AppPublicConfig);
      } else {
        setPublicConfig(null);
      }
    } catch {
      // Ignore if uninitialized or offline
      setPublicConfig(null);
    }
  }, []);

  const ensureUserProfile = useCallback(async (user: User) => {
    if (!user.emailVerified || !user.email) return null;
    const userPath = 'users';
    const userRef = doc(db, userPath, user.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const safeName = (user.displayName || user.email.split('@')[0] || 'User')
          .trim()
          .slice(0, 100);
        const safePhoto =
          user.photoURL && /^https?:\/\//.test(user.photoURL)
            ? user.photoURL.slice(0, 500)
            : '';
        await setDoc(userRef, {
          uid: user.uid,
          displayName: safeName,
          email: user.email,
          photoURL: safePhoto,
          subscriptionStatus: 'free',
          planId: 'free',
          planName: 'Free',
          expiresAt: null,
          licenseKey: '',
          notes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const created = await getDoc(userRef);
        return created.exists() ? (created.data() as UserAccount) : null;
      }
      const existingData = snap.data() as UserAccount;
      if (
        user.displayName &&
        user.displayName.trim().slice(0, 100) !== existingData.displayName
      ) {
        try {
          await updateDoc(userRef, {
            displayName: user.displayName.trim().slice(0, 100),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // non-fatal
        }
      }
      return existingData;
    } catch (error) {
      if (isOfflineFirestoreError(error)) {
        return null;
      }
      handleFirestoreError(error, OperationType.WRITE, `${userPath}/${user.uid}`);
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!firebaseUser) {
      setAccount(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
      setAccount(snap.exists() ? (snap.data() as UserAccount) : null);
    } catch (error) {
      if (isOfflineFirestoreError(error)) {
        return;
      }
      handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
    }
  }, [firebaseUser]);

  // Load public config once on startup
  useEffect(() => {
    void loadPublicConfig();
  }, [loadPublicConfig]);

  // Refresh public config automatically when coming back online
  useEffect(() => {
    if (isOnline) {
      void loadPublicConfig();
    }
  }, [isOnline, loadPublicConfig]);

  // Watch Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setAccount(null);
        setIsAdminDoc(false);
        setAuthReady(true);
        return;
      }

      if (navigator.onLine) {
        try {
          await ensureUserProfile(user);
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
        }

        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          setIsAdminDoc(adminSnap.exists());
        } catch {
          setIsAdminDoc(false);
        }
      }

      setAuthReady(true);
    });
    return unsub;
  }, [ensureUserProfile]);

  // Live listener strictly on the signed-in user's own account doc
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid || !isOnline) return;
    const path = `users/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setAccount(snap.data() as UserAccount);
        } else {
          setAccount(null);
        }
      },
      (error) => {
        if (isOfflineFirestoreError(error)) {
          return;
        }
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsub;
  }, [authReady, uid, isOnline]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google Sign-In failed.';
      setAuthError(message);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    persistOfflinePass(null);
    setCachedOfflinePass(null);
    await signOut(auth);
    setAccount(null);
    setIsAdminDoc(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      account,
      publicConfig,
      authReady,
      isAdmin,
      isOnline,
      isSubscriptionActive,
      isOfflineProAllowed,
      offlinePassPlanName: cachedOfflinePass?.planName || null,
      authError,
      signInWithGoogle,
      logout,
      refreshAccount,
      refreshPublicConfig: loadPublicConfig,
    }),
    [
      firebaseUser,
      account,
      publicConfig,
      authReady,
      isAdmin,
      isOnline,
      isSubscriptionActive,
      isOfflineProAllowed,
      cachedOfflinePass,
      authError,
      signInWithGoogle,
      logout,
      refreshAccount,
      loadPublicConfig,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

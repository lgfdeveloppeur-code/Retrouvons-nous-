import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentSingleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const FIRESTORE_DB_BASE = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;
export const FIRESTORE_PUBLIC_DOC_NAME = `${FIRESTORE_DB_BASE}/adminConfig/public`;
export const FIRESTORE_PUBLIC_BATCH_GET_URL = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents:batchGet`;

const app = initializeApp(firebaseConfig);

function createFirestoreDb(): Firestore {
  try {
    const canUseIndexedDb =
      typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';

    return initializeFirestore(
      app,
      {
        // Force HTTP long-polling so embedded iframes, VPNs, and restrictive
        // proxies never fail an initial WebChannel stream probe.
        experimentalForceLongPolling: true,
        localCache: canUseIndexedDb
          ? persistentLocalCache({
              tabManager: persistentSingleTabManager({ forceOwnership: true }),
            })
          : memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function probeFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    // Use batchGet on a public-readable document so even a missing doc returns HTTP 200
    // with zero 404 console noise and no persistent WebChannel stream.
    const res = await fetch(FIRESTORE_PUBLIC_BATCH_GET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents: [FIRESTORE_PUBLIC_DOC_NAME] }),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  await probeFirestoreConnection();
}

export function parseFriendlyFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Le quota quotidien de la base de données est atteint. Réessayez demain.';
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Accès refusé : cette partie est réservée aux deux participants autorisés.';
  }
  if (raw.includes('offline') || raw.includes('unavailable')) {
    return 'Connexion momentanément indisponible. Vérifiez votre réseau et réessayez.';
  }
  return 'Une erreur est survenue lors de la synchronisation. Veuillez réessayer.';
}

import { getAnalytics, type Analytics } from "firebase/analytics";
import { getApp, getApps, initializeApp } from "firebase/app";
import { browserSessionPersistence, getAuth, inMemoryPersistence, initializeAuth, type Auth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/**
 * Admin sign-in lasts only for this browser tab: closing the tab signs out, and sign-ins saved by older
 * versions (which kept admins signed in indefinitely) are ignored. Idle and maximum session limits are
 * enforced by the admin dashboard and the server.
 */
function createAuth(): Auth {
  try {
    return initializeAuth(app, { persistence: typeof window === "undefined" ? inMemoryPersistence : browserSessionPersistence });
  } catch {
    return getAuth(app); // Already initialised (e.g. after a hot reload in development).
  }
}

export const auth = createAuth();
export const analytics: Analytics | null =
  typeof window === "undefined" ? null : getAnalytics(app);

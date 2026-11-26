import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { ADMIN_MAX_SESSION_HOURS, SESSION_EXPIRED_CODE } from "@/lib/admin-session";

function getAdminApp() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    return null;
  }

  try {
    return getApps()[0] ?? initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  } catch (error) {
    // Malformed credentials (e.g. a badly pasted private key) behave like missing ones instead of crashing pages.
    console.error("Firebase Admin credentials are invalid. Check FIREBASE_* values in .env.local.", error);
    return null;
  }
}

export function getAdminDb() {
  const app = getAdminApp();
  return app ? getFirestore(app) : null;
}

export type AdminCheck = { ok: true } | { ok: false; status: 401 | 403 | 503; error: string; code?: string };

/**
 * Verifies the Firebase ID token on an admin request and checks the UID allowlist.
 * Failures carry a specific, safe-to-show message so setup problems are easy to diagnose.
 */
export async function checkAdminRequest(request: Request): Promise<AdminCheck> {
  const app = getAdminApp();
  if (!app) {
    return { ok: false, status: 503, error: "Server setup incomplete: add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to .env.local, then restart the server." };
  }
  const allowedUids = (process.env.ADMIN_UIDS ?? "").split(",").map((uid) => uid.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return { ok: false, status: 401, error: "Please sign in again." };
  let uid: string;
  let signedInAt: number;
  try {
    const decoded = await getAuth(app).verifyIdToken(token, true);
    uid = decoded.uid;
    signedInAt = decoded.auth_time * 1000;
  } catch (error) {
    console.error("Admin token verification failed", error);
    return { ok: false, status: 401, error: "Your session could not be verified. Sign out and sign in again. If this keeps happening, check that FIREBASE_PROJECT_ID matches NEXT_PUBLIC_FIREBASE_PROJECT_ID." };
  }
  // ID tokens refresh themselves every hour, so a sign-in could otherwise last forever.
  if (Date.now() - signedInAt > ADMIN_MAX_SESSION_HOURS * 60 * 60 * 1000) {
    return { ok: false, status: 401, error: `Your admin session has expired (${ADMIN_MAX_SESSION_HOURS} hours). Please sign in again.`, code: SESSION_EXPIRED_CODE };
  }
  if (allowedUids.length === 0) {
    return { ok: false, status: 503, error: `Server setup incomplete: add ADMIN_UIDS=${uid} to .env.local, then restart the server.` };
  }
  if (!allowedUids.includes(uid)) {
    return { ok: false, status: 403, error: `This account is not an admin. To allow it, add its user ID (${uid}) to ADMIN_UIDS in .env.local and restart the server.` };
  }
  return { ok: true };
}

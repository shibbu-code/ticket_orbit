import admin from 'firebase-admin';
import { env } from './env.js';

let firebaseInitialized = false;

export function initFirebase() {
  if (firebaseInitialized) return true;
  if (!env.firebaseServiceAccountJson) {
    console.log('[Firebase] No FIREBASE_SERVICE_ACCOUNT_JSON configured; push notifications running in simulated/in-app mode.');
    return false;
  }
  try {
    const serviceAccount = JSON.parse(env.firebaseServiceAccountJson);
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: env.firebaseProjectId || serviceAccount.project_id,
    });
    firebaseInitialized = true;
    console.log('[Firebase] Firebase Admin SDK initialized for FCM notifications.');
    return true;
  } catch (err) {
    console.warn('[Firebase] Failed to initialize Firebase Admin SDK:', err.message);
    return false;
  }
}

export async function sendPushNotification({ token, title, body, data = {} }) {
  if (!token) return { sent: false, mode: 'no_token' };
  if (!firebaseInitialized) {
    return { sent: true, mode: 'simulated', title, body, data };
  }
  try {
    const messageId = await admin.messaging().send({
      token,
      notification: { title, body },
      data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])),
    });
    return { sent: true, mode: 'fcm', messageId };
  } catch (err) {
    return { sent: false, mode: 'fcm_error', error: err.message };
  }
}

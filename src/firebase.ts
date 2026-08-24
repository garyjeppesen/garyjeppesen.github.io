import { initializeApp } from 'firebase/app'
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

export const firebaseApp =
  firebaseConfig.apiKey && firebaseConfig.projectId
    ? initializeApp(firebaseConfig)
    : null

let analytics: Analytics | null = null

export async function initAnalytics() {
  if (!firebaseApp || analytics) return analytics
  if (!(await isSupported())) return null
  analytics = getAnalytics(firebaseApp)
  return analytics
}

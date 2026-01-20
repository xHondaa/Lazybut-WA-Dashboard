import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "REDACTED_API_KEY",
  authDomain: "lazybut-whatsapp.firebaseapp.com",
  projectId: "lazybut-whatsapp",
  storageBucket: "lazybut-whatsapp.firebasestorage.app",
  messagingSenderId: "REDACTED_SENDER_ID",
  appId: "1:REDACTED_SENDER_ID:web:704bba36ce2bfb047fcfa0"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
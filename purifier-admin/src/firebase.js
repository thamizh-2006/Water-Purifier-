// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAeB_g9Dq6PNdHBwvxImNp-L-1IUfNscC0",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "water-purifier-bbfc3.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "water-purifier-bbfc3",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "water-purifier-bbfc3.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "887054203942",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:887054203942:web:03795d915cc3c98e26bae7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
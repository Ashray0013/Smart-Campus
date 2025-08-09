// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { initializeAuth, getReactNativePersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import AsyncStorage from "@react-native-async-storage/async-storage";



// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBz1I2fE7bjyIqD8CGYTzhZq9RKMd2cLvU",
  authDomain: "institutional-linkedin.firebaseapp.com",
  projectId: "institutional-linkedin",
  storageBucket: "institutional-linkedin.firebasestorage.app",
  messagingSenderId: "1020468889617",
  appId: "1:1020468889617:web:6d9d268175982c4185c9b0",
  measurementId: "G-5Y64JBSN17"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication with React Native persistence
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

export const db = getFirestore(app);
export const storage = getStorage(app);



// Log Firebase initialization for debugging
console.log("Firebase initialized with config:", {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain,
  authInstance: auth
});

// Default export for Expo Router
export default {auth, db, storage};
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyA9g2QvthaN16SCp2zmlEo9y3IzxKvzzcE",
  authDomain: "all-in-one-store-2c3f6.firebaseapp.com",
  projectId: "all-in-one-store-2c3f6",
  storageBucket: "all-in-one-store-2c3f6.firebasestorage.app",
  messagingSenderId: "218990020675",
  appId: "1:218990020675:web:5fccfafa5467a8bb4f6cf6"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

export default app;
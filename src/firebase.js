import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDxd7a5ExKkuktO1xxRp_9cYEaJaWaE0a4",
  authDomain: "foodbridge-25d82.firebaseapp.com",
  projectId: "foodbridge-25d82",
  storageBucket: "foodbridge-25d82.firebasestorage.app",
  messagingSenderId: "1005300825970",
  appId: "1:1005300825970:web:5355472d404f1ef7a867eb",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
// firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAwFyPUaF3En_sHBUsGEh23dCcN8cnY8hQ",
  authDomain: "balotelli-e0913.firebaseapp.com",
  projectId: "balotelli-e0913",
  storageBucket: "balotelli-e0913.firebasestorage.app",
  messagingSenderId: "91958618286",
  appId: "1:91958618286:web:73746651d9724f280c253f"
};

// INIZIALIZZA
export const app = initializeApp(firebaseConfig);

// 🔥 IMPORTANTE: CI DEVE ESSERE QUESTO
export const db = getFirestore(app);

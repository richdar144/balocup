import { db } from "./firebase.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

document.getElementById("loginBtn").addEventListener("click", login);

async function login() {
  const user = document.getElementById("username").value.trim();
  const pass = document.getElementById("password").value.trim();
  const error = document.getElementById("error");

  const q = query(collection(db, "admins"), where("username", "==", user));
  const snap = await getDocs(q);

  if (snap.empty) {
    error.textContent = "Credenziali errate";
    return;
  }

  let admin = null;
  snap.forEach(d => admin = d.data());

  if (admin.password !== pass) {
    error.textContent = "Password errata";
    return;
  }

  localStorage.setItem("adminUser", user);
  localStorage.setItem("adminRole", admin.ruolo);

  window.location.href = "admin.html";
}

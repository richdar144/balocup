import { db } from "./firebase.js";
import {
  collection,
  getDocs,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const lista = document.getElementById("listaMarcatori");

async function loadSquadre() {
  const snap = await getDocs(collection(db, "squadre"));
  const output = {};

  snap.forEach(docu => {
    const d = docu.data();
    // mappa giocatore → squadra
    d.giocatori.forEach(g => {
      output[g] = d.nome;
    });
  });

  return output;
}

onSnapshot(collection(db, "partite"), async snap => {
  lista.innerHTML = "";

  // mappa giocatore → squadra
  const squadreGiocatori = await loadSquadre();

  // mappa giocatore → totale gol
  const gol = {};

  snap.forEach(p => {
    const d = p.data();

    d.marcatoriCasa.forEach(m => {
      if (!gol[m]) gol[m] = 0;
      gol[m]++;
    });

    d.marcatoriTrasferta.forEach(m => {
      if (!gol[m]) gol[m] = 0;
      gol[m]++;
    });
  });

  const ordinati = Object.entries(gol).sort((a, b) => b[1] - a[1]);

  if (ordinati.length === 0) {
    lista.innerHTML = "<p>Nessun gol segnato per ora.</p>";
    return;
  }

  ordinati.forEach(([gioc, g], index) => {
    const squadra = squadreGiocatori[gioc] || "Sconosciuta";

    lista.innerHTML += `
      <div class="box" style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <b>${index + 1}) ${gioc}</b><br>
          <span style="color:#0B3D2E;font-size:14px;">${squadra}</span>
        </div>
        <div style="font-size:20px;color:#8B0000;">
          ${g} ⚽
        </div>
      </div>
    `;
  });
});

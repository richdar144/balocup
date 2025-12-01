import { db } from "./firebase.js";
import { collection, onSnapshot } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// --- CONFIGURAZIONE LOGHI ---
const nomiFileSpeciali = {
     "SSC Bari": "sscbari.jpg",
        "Red Devils": "reddevils.jpg",
        "Kean Fc": "keanfc.jpg",
        "Virtus Murat": "virtus-murat.jpg",
        "O' PSG": "o'psg.jpg",      
        "Totòriino": "totòriino.jpg", 
        "Scarpelli Fc": "scarpellifc.jpg",
        "Celestian Wolves": "celestianwolves.jpg",
        "Off Limits ": "offlimits.jpg"
};

function getLogo(nome) {
    const file = nomiFileSpeciali[nome] || `${nome}.jpg`;
    return `loghi/${file}`;
}

// Funzione Render Card
function createCard(p) {
    const isLive = p.stato === 'in_corso';
    const isEnded = p.stato === 'conclusa';
    
    // 1. Header: Minuto o Stato
    let headerInfo = "";
    if (isLive) {
        let min = "1'";
        if (p.startTimestamp) min = Math.floor((Date.now() - p.startTimestamp)/60000) + "'";
        headerInfo = `<span class="badge-live">● LIVE ${min}</span>`;
    } else if (isEnded) {
        headerInfo = `<span style="color:#28a745">FINALE</span>`;
    } else {
        headerInfo = `<span style="color:#aaa">DA GIOCARE</span>`;
    }

    // Aggiungiamo la fase (es. "Girone A" o "Quarti")
    const faseLabel = p.descrizione || (p.girone ? `GIRONE ${p.girone}` : p.fase.toUpperCase());
    
    // 2. Score
    let scoreDisplay = `<span class="lc-vs">VS</span>`;
    if (isLive || isEnded) {
        scoreDisplay = `<div class="lc-score">${p.golCasa}-${p.golTrasferta}</div>`;
    }

    // 3. Footer (Marcatori/Rigori)
    let footerHTML = "";
    
    // Rigori?
    if (p.rigoriCasa || p.rigoriTrasferta) {
        footerHTML += `<div class="lc-rigori">Rigori: ${p.rigoriCasa} - ${p.rigoriTrasferta}</div>`;
    }
    
    // Marcatori?
    const mCasa = (p.marcatoriCasa || []).join(", ");
    const mTras = (p.marcatoriTrasferta || []).join(", ");
    if (mCasa || mTras) {
        footerHTML += `<div>⚽ ${mCasa} ${mTras ? '| ' + mTras : ''}</div>`;
    }

    // Wrapper Footer
    if (footerHTML) {
        footerHTML = `<div class="lc-footer">${footerHTML}</div>`;
    }

    // Classe Live
    const cardClass = isLive ? "live-card is-live" : "live-card";

    return `
    <div class="${cardClass}">
        
        <div class="lc-header">
            <span style="margin-right:10px;">${faseLabel}</span>
            ${headerInfo}
        </div>

        <div class="lc-body">
            
            <div class="lc-team">
                <img src="${getLogo(p.squadraCasa)}" class="lc-logo" onerror="this.style.display='none'">
                <div class="lc-name">${p.squadraCasa}</div>
            </div>

            ${scoreDisplay}

            <div class="lc-team">
                <img src="${getLogo(p.squadraTrasferta)}" class="lc-logo" onerror="this.style.display='none'">
                <div class="lc-name">${p.squadraTrasferta}</div>
            </div>

        </div>

        ${footerHTML}

    </div>
    `;
}

// ASCOLTO DB
onSnapshot(collection(db, "partite"), (snap) => {
    // Pulisci contenitori
    const containerLive = document.getElementById("container-live");
    const containerA = document.getElementById("gironeA");
    const containerB = document.getElementById("gironeB");
    const containerC = document.getElementById("gironeC");
    const containerFinali = document.getElementById("faseFinale");

    if(containerLive) containerLive.innerHTML = "";
    if(containerA) containerA.innerHTML = "";
    if(containerB) containerB.innerHTML = "";
    if(containerC) containerC.innerHTML = "";
    if(containerFinali) containerFinali.innerHTML = "";

    const docs = [];
    snap.forEach(d => docs.push(d.data()));

    // Ordina: Live > Da Giocare > Finite
    docs.sort((a, b) => {
        const o = { "in_corso": 1, "da_giocare": 2, "conclusa": 3 };
        return o[a.stato] - o[b.stato];
    });

    let liveCount = 0;

    docs.forEach(p => {
        const html = createCard(p);

        // Se Live va nel box in alto
        if (p.stato === 'in_corso' && containerLive) {
            containerLive.innerHTML += html;
            liveCount++;
        }

        // Distribuisci nelle sezioni
        if (p.girone === "A") containerA.innerHTML += html;
        else if (p.girone === "B") containerB.innerHTML += html;
        else if (p.girone === "C") containerC.innerHTML += html;
        else if (p.fase && p.fase !== "gironi") containerFinali.innerHTML += html;
    });

    // Titolo Live
    if (liveCount > 0 && containerLive) {
        containerLive.insertAdjacentHTML("afterbegin", '<h2 class="section-title" style="color:#dc3545; border-color:#dc3545;">🔴 IN DIRETTA</h2>');
    }
});
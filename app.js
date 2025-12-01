import { db } from "./firebase.js";
import { collection, getDocs, onSnapshot } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// Loghi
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

async function calcolaClassifica() {
    let datiSquadre = {}; 
    let gironiMap = { "A": [], "B": [], "C": [] };

    try {
        const snapSquadre = await getDocs(collection(db, "squadre"));
        
        snapSquadre.forEach(doc => {
            const s = doc.data();
            datiSquadre[s.nome] = { nome: s.nome, girone: s.girone, punti: 0, gf:0, gs:0, dr:0 };
            if (gironiMap[s.girone]) gironiMap[s.girone].push(s.nome);
        });

        onSnapshot(collection(db, "partite"), (snapPartite) => {
            for (let nome in datiSquadre) {
                datiSquadre[nome].punti = 0; 
                datiSquadre[nome].gf = 0; datiSquadre[nome].gs = 0; datiSquadre[nome].dr = 0;
            }

            snapPartite.forEach(doc => {
                const p = doc.data();
                if (p.stato === "conclusa" && p.girone) {
                    const casa = datiSquadre[p.squadraCasa];
                    const tras = datiSquadre[p.squadraTrasferta];
                    if (casa && tras) {
                        casa.gf+=p.golCasa; casa.gs+=p.golTrasferta;
                        tras.gf+=p.golTrasferta; tras.gs+=p.golCasa;
                        if(p.golCasa>p.golTrasferta) casa.punti+=3;
                        else if(p.golCasa<p.golTrasferta) tras.punti+=3;
                        else { casa.punti+=1; tras.punti+=1; }
                        casa.dr = casa.gf-casa.gs; tras.dr = tras.gf-tras.gs;
                    }
                }
            });

            renderLista("classA", gironiMap.A, datiSquadre);
            renderLista("classB", gironiMap.B, datiSquadre);
            renderLista("classC", gironiMap.C, datiSquadre);
        });

    } catch (error) { console.error("Errore:", error); }
}

function renderLista(containerId, lista, dati) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let arr = lista.map(nome => dati[nome]);
    // Ordina
    arr.sort((a, b) => (b.punti - a.punti) || (b.dr - a.dr) || (b.gf - a.gf));

    let html = "";

    arr.forEach((s, index) => {
        if (!s) return;
        const logo = `loghi/${nomiFileSpeciali[s.nome] || s.nome + '.jpg'}`;
        const punti = (s.punti !== undefined) ? s.punti : 0;

        html += `
            <div class="rank-row">
                
                <div class="rank-left">
                    <span class="r-pos">${index + 1}</span>
                    <img src="${logo}" class="r-logo" onerror="this.style.display='none'">
                    <span class="r-name">${s.nome}</span>
                </div>

                <div class="rank-right">
                    <span class="r-pts">${punti}</span>
                </div>

            </div>
        `;
    });

    container.innerHTML = html;
}

calcolaClassifica();
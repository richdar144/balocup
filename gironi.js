import { db } from "./firebase.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

async function caricaGironi() {
    const listaA = document.getElementById("gironeA");
    const listaB = document.getElementById("gironeB");
    const listaC = document.getElementById("gironeC");

    // --- CONFIGURAZIONE NOMI FILE ---
    // A sinistra il nome ESATTO che hai messo nell'Admin.
    // A destra il nome ESATTO del file immagine che hai caricato.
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

    if(listaA) listaA.innerHTML = '<li style="text-align:center; color:#aaa;">Caricamento...</li>';
    if(listaB) listaB.innerHTML = '<li style="text-align:center; color:#aaa;">Caricamento...</li>';
    if(listaC) listaC.innerHTML = '<li style="text-align:center; color:#aaa;">Caricamento...</li>';

    try {
        const snap = await getDocs(collection(db, "squadre"));
        const gruppi = { A: [], B: [], C: [] };

        snap.forEach(doc => {
            const s = doc.data();
            if (s.girone && gruppi[s.girone]) {
                gruppi[s.girone].push(s.nome);
            }
        });

        const renderLista = (el, arraySquadre) => {
            if (!el) return;
            el.innerHTML = "";
            
            if (arraySquadre.length === 0) {
                el.innerHTML = '<li style="font-style:italic; opacity:0.6;">Nessuna squadra</li>';
                return;
            }

            arraySquadre.sort(); 

            arraySquadre.forEach(nome => {
                // Se il nome è nella lista speciale usa quello, altrimenti usa nome.jpg
                const nomeFile = nomiFileSpeciali[nome] || `${nome}.jpg`;
                const percorsoLogo = `loghi/${nomeFile}`;

                el.innerHTML += `
                    <li>
                        <img src="${percorsoLogo}" class="team-logo" onerror="this.src='loghi/default.png'; this.onerror=null;">
                        <span class="team-name">${nome}</span>
                    </li>
                `;
            });
        };

        renderLista(listaA, gruppi.A);
        renderLista(listaB, gruppi.B);
        renderLista(listaC, gruppi.C);

    } catch (error) {
        console.error("Errore caricamento gironi:", error);
    }
}

caricaGironi();
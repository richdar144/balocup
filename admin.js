import { db } from "./firebase.js";
import {
    collection,
    addDoc,
    onSnapshot,
    updateDoc,
    deleteDoc,
    doc,
    getDocs,
    writeBatch,
    arrayUnion,
    arrayRemove,
    setDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// --- BENVENUTO ADMIN ---
document.addEventListener("DOMContentLoaded", () => {
    const username = localStorage.getItem("adminUser") || "Admin";
    const welcomeDiv = document.getElementById("adminWelcome");
    if (welcomeDiv) {
        const nomeCapitalized = username.charAt(0).toUpperCase() + username.slice(1);
        welcomeDiv.innerHTML = `👋 Ciao, <strong style="color: #4ea4ff; font-size: 1.1rem; display:block; margin-top:5px;">${nomeCapitalized}</strong>`;
    }
});

// --- CONFIGURAZIONE LOGHI ---
const nomiFileSpeciali = {
    "SSC BARI": "sscbari.jpg",
    "Red Devils": "reddevils.jpg",
    "Kean FC": "keanfc.jpg",
    "Virtus Murat": "virtus-murat.jpg",
    "O PSG": "o'psg.jpg",
    "Totòriino": "totòriino.jpg",
    "Scarpelli FC": "scarpellifc.jpg",
    "Celestian Wolves": "celestianwolves.jpg",
    "Off Limits": "offlimits.jpg"
};

function getLogo(nome) {
    const file = nomiFileSpeciali[nome] || `${nome}.jpg`;
    return `loghi/${file}`;
}

// ======================================================
// 1. GESTIONE SQUADRE
// ======================================================
window.addTeam = async (girone) => {
    const input = document.getElementById(`input${girone}`);
    const nome = input.value.trim();
    if (!nome) return alert("Scrivi il nome!");
    try {
        await addDoc(collection(db, "squadre"), { nome: nome, girone: girone, giocatori: [] });
        input.value = "";
    } catch (e) { alert("Errore aggiunta squadra"); }
};

window.deleteTeam = async (id) => { if(confirm("Eliminare?")) await deleteDoc(doc(db, "squadre", id)); };

window.addPlayer = async (id) => {
    const n = prompt("Nome:"); if(n) await updateDoc(doc(db, "squadre", id), { giocatori: arrayUnion(n) });
};
window.removePlayer = async (id, n) => {
    if(confirm(`Eliminare ${n}?`)) await updateDoc(doc(db, "squadre", id), { giocatori: arrayRemove(n) });
};

onSnapshot(collection(db, "squadre"), (snap) => {
    const liste = { "A": document.getElementById("listaA"), "B": document.getElementById("listaB"), "C": document.getElementById("listaC") };
    if(liste.A) liste.A.innerHTML = ""; if(liste.B) liste.B.innerHTML = ""; if(liste.C) liste.C.innerHTML = "";

    snap.forEach(d => {
        const data = d.data();
        if (liste[data.girone]) {
            const gHTML = (data.giocatori||[]).map(g => `<span style="font-size:0.8rem;background:#eee;padding:2px 5px;margin-right:3px;cursor:pointer;" onclick="removePlayer('${d.id}','${g}')">${g}</span>`).join("");
            liste[data.girone].innerHTML += `
            <li style="margin-bottom:10px;padding:10px;border:1px solid #ddd;background:#fff;border-radius:5px;">
                <div style="display:flex;justify-content:space-between;font-weight:bold;">${data.nome} <button onclick="deleteTeam('${d.id}')" style="color:red;border:none;background:none;cursor:pointer;">🗑</button></div>
                <div style="margin-top:5px;font-size:0.9rem;color:#666;">${gHTML} <button onclick="addPlayer('${d.id}')" style="background:#007bff;color:white;border:none;border-radius:3px;">+</button></div>
            </li>`;
        }
    });
});

// ======================================================
// 2. GENERA PARTITE
// ======================================================
const btnGen = document.getElementById("generaPartite");
if (btnGen) {
    btnGen.addEventListener("click", async () => {
        if (!confirm("⚠️ ATTENZIONE: Cancellerà TUTTE le partite. Procedere?")) return;
        
        const bDelete = writeBatch(db);
        const old = await getDocs(collection(db, "partite"));
        old.forEach(d => bDelete.delete(d.ref));
        await bDelete.commit();

        const batch = writeBatch(db);
        let count = 0;
        const snap = await getDocs(collection(db, "squadre"));
        const teams = [];
        snap.forEach(d => teams.push(d.data()));
        const gironi = { A: [], B: [], C: [] };
        teams.forEach(t => { if(gironi[t.girone]) gironi[t.girone].push(t.nome); });

        for (const g in gironi) {
            const sq = gironi[g];
            for (let i=0; i<sq.length; i++) {
                for (let j=i+1; j<sq.length; j++) {
                    const c = sq[i], t = sq[j];
                    const id1 = `${c.replace(/\s/g,'')}-${t.replace(/\s/g,'')}`;
                    const id2 = `${t.replace(/\s/g,'')}-${c.replace(/\s/g,'')}`;
                    [id1, id2].forEach((id, x) => {
                        batch.set(doc(db, "partite", id), {
                            girone: g, fase: "gironi", squadraCasa: x==0?c:t, squadraTrasferta: x==0?t:c,
                            golCasa: 0, golTrasferta: 0, rigoriCasa: 0, rigoriTrasferta: 0,
                            stato: "da_giocare", marcatoriCasa:[], marcatoriTrasferta:[], mvp:""
                        });
                    });
                    count+=2;
                }
            }
        }
        await batch.commit();
        document.getElementById("filtroFase").value = "gironi"; 
        alert(`Fatto! Generate ${count} partite.`);
    });
}

// ======================================================
// 3. AUTOMAZIONE FASI FINALI
// ======================================================
function getWinner(p) {
    if (p.stato !== "conclusa") return null;
    if (p.golCasa > p.golTrasferta) return { winner: p.squadraCasa, loser: p.squadraTrasferta };
    if (p.golTrasferta > p.golCasa) return { winner: p.squadraTrasferta, loser: p.squadraCasa };
    if (!p.girone) {
        const rc = p.rigoriCasa || 0;
        const rt = p.rigoriTrasferta || 0;
        if (rc > rt) return { winner: p.squadraCasa, loser: p.squadraTrasferta };
        if (rt > rc) return { winner: p.squadraTrasferta, loser: p.squadraCasa };
    }
    return null;
}

function createMatch(batch, casa, tras, fase, desc) {
    const id = `${fase.toUpperCase()}-${casa.replace(/\s/g,'')}-${tras.replace(/\s/g,'')}`;
    const ref = doc(db, "partite", id);
    batch.set(ref, {
        fase: fase, descrizione: desc,
        squadraCasa: casa, squadraTrasferta: tras,
        golCasa: 0, golTrasferta: 0, rigoriCasa: 0, rigoriTrasferta: 0,
        stato: "da_giocare", marcatoriCasa: [], marcatoriTrasferta: [], mvp: "", girone: null
    });
}

const btnQuarti = document.getElementById("btnGeneraQuarti");
if (btnQuarti) {
    btnQuarti.addEventListener("click", async () => {
        if (!confirm("Generare i Quarti dai Gironi?")) return;
        const snapS = await getDocs(collection(db, "squadre"));
        const snapP = await getDocs(collection(db, "partite"));
        const stats = {};
        snapS.forEach(d => { const n = d.data().nome; stats[n] = { nome: n, pt: 0, gf: 0, gs: 0 }; });

        snapP.forEach(doc => {
            const p = doc.data();
            if (p.stato !== "conclusa" || !p.girone) return;
            const c = p.squadraCasa, t = p.squadraTrasferta;
            if(stats[c] && stats[t]) {
                stats[c].gf+=p.golCasa; stats[c].gs+=p.golTrasferta;
                stats[t].gf+=p.golTrasferta; stats[t].gs+=p.golCasa;
                if(p.golCasa>p.golTrasferta) stats[c].pt+=3;
                else if(p.golCasa<p.golTrasferta) stats[t].pt+=3;
                else { stats[c].pt++; stats[t].pt++; }
            }
        });

        let ranking = Object.values(stats);
        ranking.sort((a,b) => (b.pt-a.pt) || ((b.gf-b.gs)-(a.gf-a.gs)) || (b.gf-a.gf));

        if (ranking.length < 8) return alert("Servono almeno 8 squadre!");
        const top8 = ranking.slice(0, 8);
        const batch = writeBatch(db);

        createMatch(batch, top8[0].nome, top8[7].nome, "quarti", "QUARTI A (1° vs 8°)");
        createMatch(batch, top8[1].nome, top8[6].nome, "quarti", "QUARTI B (2° vs 7°)");
        createMatch(batch, top8[2].nome, top8[5].nome, "quarti", "QUARTI C (3° vs 6°)");
        createMatch(batch, top8[3].nome, top8[4].nome, "quarti", "QUARTI D (4° vs 5°)");

        await batch.commit();
        document.getElementById("filtroFase").value = "quarti";
        alert("Quarti Generati!");
    });
}

const btnSemi = document.getElementById("btnGeneraSemifinali");
if (btnSemi) {
    btnSemi.addEventListener("click", async () => {
        if (!confirm("Generare Semifinali?")) return;
        const snap = await getDocs(collection(db, "partite"));
        let quarti = [];
        snap.forEach(d => { if (d.data().fase === 'quarti') quarti.push(d.data()); });
        if (quarti.length !== 4) return alert("Servono 4 quarti.");
        quarti.sort((a, b) => a.descrizione.localeCompare(b.descrizione));
        
        const qA = getWinner(quarti[0]); const qB = getWinner(quarti[1]);
        const qC = getWinner(quarti[2]); const qD = getWinner(quarti[3]);
        if (!qA || !qB || !qC || !qD) return alert("Concludi tutti i quarti!");

        const batch = writeBatch(db);
        createMatch(batch, qA.winner, qD.winner, "semifinale", "SEMIFINALE 1");
        createMatch(batch, qB.winner, qC.winner, "semifinale", "SEMIFINALE 2");

        await batch.commit();
        document.getElementById("filtroFase").value = "semifinale";
        alert("Semifinali Generate!");
    });
}

const btnFinali = document.getElementById("btnGeneraFinali");
if (btnFinali) {
    btnFinali.addEventListener("click", async () => {
        if (!confirm("Generare Finali?")) return;
        const snap = await getDocs(collection(db, "partite"));
        let semi = [];
        snap.forEach(d => { if (d.data().fase === 'semifinale') semi.push(d.data()); });
        if (semi.length !== 2) return alert("Servono 2 semifinali.");
        semi.sort((a, b) => a.descrizione.localeCompare(b.descrizione));

        const s1 = getWinner(semi[0]); const s2 = getWinner(semi[1]);
        if (!s1 || !s2) return alert("Concludi le semifinali!");

        const batch = writeBatch(db);
        createMatch(batch, s1.winner, s2.winner, "finale", "FINALE 1° POSTO");
        createMatch(batch, s1.loser, s2.loser, "finale_34", "FINALE 3° POSTO");

        await batch.commit();
        document.getElementById("filtroFase").value = "finale";
        alert("Finali Generate!");
    });
}

// ======================================================
// 4. GESTIONE LIVE PARTITE (RENDER PULITO)
// ======================================================
let mappaGiocatori = {};
let tutteLePartite = [];

async function caricaG() {
    const s = await getDocs(collection(db, "squadre"));
    s.forEach(d => mappaGiocatori[d.data().nome] = d.data().giocatori || []);
}
caricaG();

document.getElementById("filtroFase").addEventListener("change", () => { renderPartite(); });

function genSel(team, n, current) {
    const pl = mappaGiocatori[team] || [];
    let h = "";
    for(let i=0; i<(parseInt(n)||0); i++) {
        const val = current[i] || "";
        let ops = `<option value="">-- Gol --</option>`;
        pl.forEach(g => ops+=`<option value="${g}" ${g===val?'selected':''}>${g}</option>`);
        h += `<select style="margin-bottom:5px; width:100%; padding:5px;">${ops}</select>`;
    }
    return h;
}

window.aggiornaUI = (id, side, team) => {
    // 1. Aggiorna tendine
    const num = document.getElementById(side=='casa'?`golCasa_${id}`:`golTras_${id}`).value;
    const div = document.getElementById(side=='casa'?`containerCasa_${id}`:`containerTras_${id}`);
    const curr = [];
    div.querySelectorAll("select").forEach(s => curr.push(s.value));
    div.innerHTML = genSel(team, num, curr);

    // 2. Controllo Rigori (Solo se NON è girone)
    const card = document.getElementById(`card_${id}`);
    const isGirone = card.dataset.isgirone === "true";
    if (!isGirone) {
        const gc = parseInt(document.getElementById(`golCasa_${id}`).value) || 0;
        const gt = parseInt(document.getElementById(`golTras_${id}`).value) || 0;
        const rigoriBox = document.getElementById(`boxRigori_${id}`);
        if (rigoriBox) {
            if (gc === gt) rigoriBox.style.display = 'flex';
            else rigoriBox.style.display = 'none';
        }
    }
};

onSnapshot(collection(db, "partite"), (snap) => {
    tutteLePartite = [];
    snap.forEach(d => tutteLePartite.push({id:d.id, ...d.data()}));
    renderPartite();
});

function renderPartite() {
    const div = document.getElementById("listaPartite");
    if(!div) return;
    div.innerHTML = "";
    const filtro = document.getElementById("filtroFase").value;

    const filtrate = tutteLePartite.filter(p => {
        if (filtro === "tutte") return true;
        if (filtro === "gironi") return p.girone != null;
        if (filtro === "quarti") return p.fase === "quarti";
        if (filtro === "semifinale") return p.fase === "semifinale";
        if (filtro === "finale") return (p.fase === "finale" || p.fase === "finale_34");
        return true;
    });

    if(filtrate.length === 0) {
        div.innerHTML = "<p style='text-align:center; padding:20px; color:#999;'>Nessuna partita per questa fase.</p>";
        return;
    }
    
    filtrate.sort((a,b) => {
        const o = { "in_corso":1, "da_giocare":2, "conclusa":3 };
        return o[a.stato] - o[b.stato];
    });

    filtrate.forEach(p => {
        const live = p.stato==="in_corso";
        const ended = p.stato==="conclusa";
        const style = live ? "border-left:8px solid #dc3545" : (ended ? "border-left:8px solid #28a745" : "border-left:8px solid #ccc");
        let label = p.girone ? `GIRONE ${p.girone}` : (p.descrizione || p.fase.toUpperCase());
        let timer = "00'";
        if(live && p.startTimestamp) timer = Math.floor((Date.now()-p.startTimestamp)/60000)+"'";
        if(ended) timer = "FT";

        const allP = [...(mappaGiocatori[p.squadraCasa]||[]), ...(mappaGiocatori[p.squadraTrasferta]||[])];
        const mvpOpt = `<option value="">MVP</option>`+allP.map(g=>`<option value="${g}" ${p.mvp===g?'selected':''}>${g}</option>`).join("");
        
        const isGirone = !!p.girone;
        const isPareggio = p.golCasa == p.golTrasferta;
        const displayRigori = (!isGirone && isPareggio) ? 'flex' : 'none';

        const logoCasa = getLogo(p.squadraCasa);
        const logoTras = getLogo(p.squadraTrasferta);

        div.innerHTML += `
        <div class="match-card" id="card_${p.id}" data-isgirone="${isGirone}" style="background:#fff;padding:20px;margin-bottom:20px;border-radius:12px;box-shadow:0 4px 10px rgba(0,0,0,0.1); ${style}">
            
            <div class="match-header-mobile">
                <b style="color:#d4af37; font-size:0.9rem; text-transform:uppercase;">${label}</b>
                <div style="display:flex; align-items:center; gap:5px;">
                    <span style="background:#222;color:#0f0;padding:4px 8px;border-radius:4px;font-family:monospace;font-weight:bold;">${timer}</span>
                    ${!live && !ended ? `<button onclick="toggle('${p.id}','in_corso')" style="padding:2px 8px; cursor:pointer;">▶</button>`:''}
                    ${live ? `<button onclick="toggle('${p.id}','conclusa')" style="padding:2px 8px; cursor:pointer;">■</button>`:''}
                </div>
            </div>
            
            <div class="team-container">
                
                <div class="team-box">
                    <img src="${logoCasa}" style="width:60px; height:60px; object-fit:cover; border-radius:50%; border:2px solid #eee;" onerror="this.style.display='none'">
                    <b style="color:#007bff; font-size:1.1rem; text-align:center;">${p.squadraCasa}</b>
                    <input type="number" id="golCasa_${p.id}" value="${p.golCasa}" 
                        class="score-input-mobile"
                        oninput="aggiornaUI('${p.id}','casa','${p.squadraCasa}')">
                </div>

                <div class="team-box">
                    <img src="${logoTras}" style="width:60px; height:60px; object-fit:cover; border-radius:50%; border:2px solid #eee;" onerror="this.style.display='none'">
                    <b style="color:#dc3545; font-size:1.1rem; text-align:center;">${p.squadraTrasferta}</b>
                    <input type="number" id="golTras_${p.id}" value="${p.golTrasferta}" 
                        class="score-input-mobile"
                        oninput="aggiornaUI('${p.id}','tras','${p.squadraTrasferta}')">
                </div>

            </div>

            <div id="boxRigori_${p.id}" style="display:${displayRigori}; justify-content:center; align-items:center; gap:15px; margin-bottom:15px; background:#ffebeb; padding:10px; border-radius:8px;">
                <span style="color:#721c24; font-weight:bold; font-size:0.9rem;">RIGORI:</span>
                <input type="number" id="rigCasa_${p.id}" value="${p.rigoriCasa || 0}" style="width:50px; text-align:center;">
                <span style="font-weight:bold;">-</span>
                <input type="number" id="rigTras_${p.id}" value="${p.rigoriTrasferta || 0}" style="width:50px; text-align:center;">
            </div>

            <hr style="margin:10px 0;border:0;border-top:1px solid #eee">
            
            <div class="details-box">
                <div style="display:flex;gap:10px; flex-wrap:wrap; justify-content:space-between;">
                    <div id="containerCasa_${p.id}" style="flex:1; min-width:45%;">
                        <h5 style="color:#007bff;">${p.squadraCasa} - Gol</h5>
                        ${genSel(p.squadraCasa, p.golCasa, p.marcatoriCasa||[])}
                    </div>
                    <div id="containerTras_${p.id}" style="flex:1; min-width:45%;">
                        <h5 style="color:#dc3545;">${p.squadraTrasferta} - Gol</h5>
                        ${genSel(p.squadraTrasferta, p.golTrasferta, p.marcatoriTrasferta||[])}
                    </div>
                </div>

                <div style="margin-top:15px;">
                    <label style="font-size:0.8rem; font-weight:bold;">MVP:</label>
                    <select id="mvp_${p.id}" style="width:100%; padding:8px; border-radius:5px;">${mvpOpt}</select>
                </div>
            </div>

            <button onclick="save('${p.id}', ${!isGirone})" class="btn-save-mobile">💾 SALVA MODIFICHE</button>
        </div>`;
    });
}

window.toggle = async (id, s) => { 
    if(s=='conclusa' && !confirm("Fine partita?")) return;
    await updateDoc(doc(db,"partite",id),{stato:s, startTimestamp: s=='in_corso'?Date.now():null}); 
};

window.save = async (id, isFaseFinale) => {
    const gc = parseInt(document.getElementById(`golCasa_${id}`).value) || 0;
    const gt = parseInt(document.getElementById(`golTras_${id}`).value) || 0;
    const mvp = document.getElementById(`mvp_${id}`).value;
    
    let rc = 0, rt = 0;
    if (isFaseFinale && gc === gt) {
        rc = parseInt(document.getElementById(`rigCasa_${id}`).value) || 0;
        rt = parseInt(document.getElementById(`rigTras_${id}`).value) || 0;
    }

    const mc = [], mt = [];
    document.getElementById(`containerCasa_${id}`).querySelectorAll("select").forEach(s=>{if(s.value)mc.push(s.value)});
    document.getElementById(`containerTras_${id}`).querySelectorAll("select").forEach(s=>{if(s.value)mt.push(s.value)});
    
    await updateDoc(doc(db,"partite",id), {
        golCasa: gc, golTrasferta: gt, 
        rigoriCasa: rc, rigoriTrasferta: rt,
        marcatoriCasa: mc, marcatoriTrasferta: mt, mvp: mvp
    });
    alert("✅ Salvato!");
};
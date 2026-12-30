/* SEVEX6 Vehicle Manager — local garage draft. GPL-3.0; see LICENSE, NOTICE and CREDITS.md. */
(()=>{"use strict";
const STORE="sevex6.vehicleDraft.v2";let catalog=[],draft=[];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const root=()=>document.getElementById("vehicleManager");
const persist=()=>{try{localStorage.setItem(STORE,JSON.stringify(draft));localStorage.removeItem("sevex6.vehicleDraft.v1")}catch(e){announce("Spazio locale non disponibile: bozza non salvata.")}};
let message="";
function announce(s){message=s;const n=root()?.querySelector("[data-vm-message]");if(n)n.textContent=s}
function render(){
 const el=root();if(!el)return;
 const q=(el.querySelector("#vmSearch")?.value||"").trim().toLowerCase();
 const cat=el.querySelector("#vmCategory")?.value||"";
 const list=catalog.filter(v=>(!cat||v.category===cat)&&(!q||[v.name,v.model,v.category,v.hash].join(" ").toLowerCase().includes(q))).slice(0,100);
 const selected=new Set(draft.map(v=>v.hash));
 const rows=list.map(v=>{const added=selected.has(v.hash);return `<article class="item"><div style="min-width:0;flex:1"><b>${esc(v.name||v.model||"Modello senza nome")}</b><small>${esc(v.category)} · ${esc(v.hash)} · ${v.evidence==="garage_seen"?"Osservato in garage":"Non osservato in garage"}</small></div><button type="button" class="smallbtn" data-vm-action="${added?"remove":"add"}" data-hash="${esc(v.hash)}">${added?"Rimuovi":"Aggiungi"}</button></article>`}).join("");
 const garage=draft.map(v=>`<article class="item"><div style="min-width:0;flex:1"><b>${esc(v.name)}</b><small>${esc(v.category)} · ${esc(v.hash)}</small></div><button type="button" class="smallbtn" data-vm-action="remove" data-hash="${esc(v.hash)}">Rimuovi</button></article>`).join("");
 el.innerHTML=`<div class="card"><div class="row"><b>Catalogo veicoli</b><span class="state ready">${catalog.length} MODELLI</span></div><p class="muted">Tocca Aggiungi per inserire un veicolo nella bozza. Il pulsante diventa Rimuovi e puoi toglierlo anche dalla lista del garage.</p><input id="vmSearch" type="search" placeholder="Cerca veicolo o hash…" value="${esc(q)}"><select id="vmCategory"><option value="">Tutte le categorie</option>${[...new Set(catalog.map(v=>v.category))].sort().map(c=>`<option value="${esc(c)}" ${cat===c?"selected":""}>${esc(c)}</option>`).join("")}</select><div class="muted" style="margin:8px 0">Risultati: ${list.length} · massimo 100 mostrati</div><div class="list">${rows||"<p class='muted'>Nessun risultato.</p>"}</div></div><div class="card"><div class="row"><b>Il mio garage — bozza locale</b><span class="state demo">${draft.length} VEICOLI</span></div><div class="list">${garage||"<p class='muted'>Nessun veicolo aggiunto.</p>"}</div><div class="row" style="margin-top:12px"><button type="button" id="vmExport" class="action">Esporta bozza JSON</button><button type="button" id="vmClear" class="secondary" ${draft.length?"":"disabled"}>Svuota</button></div><p class="muted" data-vm-message aria-live="polite">${esc(message||"Le modifiche restano locali e non alterano il salvataggio del gioco.")}</p></div>`;
}
function remove(hash){const before=draft.length;draft=draft.filter(v=>v.hash!==hash);if(draft.length!==before){persist();message="Veicolo rimosso dalla bozza.";render()}}
function add(hash){if(draft.some(v=>v.hash===hash)){remove(hash);return}const v=catalog.find(x=>x.hash===hash);if(!v)return;draft.push({hash:v.hash,model:v.model,name:v.name,category:v.category,specHash:v.specHash,evidence:v.evidence});persist();message="Veicolo aggiunto. Puoi rimuoverlo in qualsiasi momento.";render()}
function exportDraft(){const blob=new Blob([JSON.stringify({product:"SEVEX6",type:"vehicle-garage-draft",warning:"Not a game-save patch",vehicles:draft},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="sevex6-vehicle-garage-draft.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function bind(){const el=root();if(!el||el.dataset.bound)return;el.dataset.bound="1";
 el.addEventListener("click",e=>{const b=e.target.closest("[data-vm-action],#vmClear,#vmExport");if(!b)return;if(b.dataset.vmAction==="add")add(b.dataset.hash);else if(b.dataset.vmAction==="remove")remove(b.dataset.hash);else if(b.id==="vmClear"){draft=[];persist();message="Garage svuotato.";render()}else if(b.id==="vmExport")exportDraft()});
 el.addEventListener("input",e=>{if(e.target.id!=="vmSearch")return;const value=e.target.value;const pos=e.target.selectionStart;render();const n=el.querySelector("#vmSearch");n.focus();n.setSelectionRange(pos,pos)});
 el.addEventListener("change",e=>{if(e.target.id==="vmCategory")render()});
}
async function init(){const el=root();if(!el)return;bind();try{const raw=localStorage.getItem(STORE)||localStorage.getItem("sevex6.vehicleDraft.v1")||"[]";const parsed=JSON.parse(raw);draft=Array.isArray(parsed)?parsed:[]}catch{draft=[]}try{const r=await fetch("./vehicle-catalog.json");if(!r.ok)throw Error("HTTP "+r.status);catalog=await r.json();render()}catch(e){el.innerHTML='<div class="card"><b>Catalogo non disponibile</b><p class="muted">Impossibile caricare il database veicoli.</p></div>'}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
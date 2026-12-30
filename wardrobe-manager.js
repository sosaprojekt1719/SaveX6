(()=>{"use strict";
const KEY="sevex6.wardrobe.v1";
const $=id=>document.getElementById(id);
const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x:[]}catch{return[]}};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(){const root=$("wardrobeList");if(!root)return;const data=read();root.innerHTML=data.length?data.map((o,i)=>'<article class="item"><div style="min-width:0;flex:1"><b>'+esc(o.name)+'</b><small>'+esc([o.top,o.legs,o.shoes,o.head,o.accessory].filter(x=>x&&x!=="Nessuno").join(" · ")||"Nessun capo")+'</small></div><span style="width:22px;height:22px;border-radius:50%;background:'+esc(o.color)+'"></span><button type="button" class="smallbtn" data-wardrobe-remove="'+i+'">Rimuovi</button></article>').join(""):'<p class="muted">Nessun outfit salvato.</p>'}
function save(){const name=$("outfitName").value.trim()||"Outfit senza nome";const data=read();data.push({id:Date.now(),name,top:$("wardrobeTop").value,legs:$("wardrobeLegs").value,shoes:$("wardrobeShoes").value,head:$("wardrobeHead").value,accessory:$("wardrobeAccessory").value,color:$("wardrobeColor").value});localStorage.setItem(KEY,JSON.stringify(data));$("wardrobeStatus").textContent="Outfit salvato sul dispositivo.";render()}
function remove(i){const data=read();data.splice(i,1);localStorage.setItem(KEY,JSON.stringify(data));$("wardrobeStatus").textContent="Outfit rimosso.";render()}
function exportAll(){const blob=new Blob([JSON.stringify({product:"SEVEX6",type:"wardrobe-presets",outfits:read()},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="sevex6-outfits.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
document.addEventListener("click",e=>{if(e.target.closest("#wardrobeSave"))save();if(e.target.closest("#wardrobeExport"))exportAll();const b=e.target.closest("[data-wardrobe-remove]");if(b)remove(Number(b.dataset.wardrobeRemove))});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render);else render();
})();
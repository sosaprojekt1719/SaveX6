/* SEVEX6 Intelligence — local, rule-based story guide prototype.
 * No external API, account, token or paid inference service is required.
 * Game facts are versioned with provenance and confidence; community claims are never promoted automatically.
 */
(function(){
  "use strict";
  const DB = {
    game: "GTA VI",
    revision: "0.1.0",
    structure: {
      chapters: 5,
      mainMissionsReported: 109,
      optionalMissionsReported: 27,
      endingsReported: 8,
      status: "secondary-source-reported",
      sources: [
        "https://www.gtabase.com/gta-6/missions/",
        "https://www.keengamer.com/articles/guides/gta-6-all-story-mission-choices-and-consequences/",
        "https://www.powerpyx.com/gta-6-full-walkthrough-all-missions/"
      ]
    },
    objectives: [
      {id:"best-ending",label:"Finale desiderato",description:"Privilegia scelte e condizioni che le fonti collegano al finale che vuoi ottenere."},
      {id:"completion",label:"Completamento 100%",description:"Tieni traccia di missioni, attività, collezionabili e contenuti perdibili."},
      {id:"preserve-people",label:"Preservare personaggi e relazioni",description:"Segnala le scelte che possono incidere su personaggi o rapporti."},
      {id:"explore",label:"Esplorazione completa",description:"Privilegia attività secondarie, segreti e contenuti opzionali."},
      {id:"free",label:"Percorso libero",description:"Mostra conseguenze note senza imporre un percorso."}
    ],
    checkpoints: [
      {
        id:"sunset-raul",
        chapter:4,
        mission:"Sunset",
        phase:"Scelta su Raul",
        prompt:"Quale situazione descrive quello che vedi?",
        choices:[
          {id:"shoot",label:"Jason spara a Raul",outcome:"Secondo la guida consultata, Raul muore comunque in questa sequenza.",confidence:"guide-reported",sources:["https://www.keengamer.com/articles/guides/gta-6-all-story-mission-choices-and-consequences/"]},
          {id:"refuse",label:"Jason rifiuta di sparare",outcome:"Secondo la stessa guida, Lucia spara a Raul al posto di Jason: la scelta cambia chi compie l'azione, non l'esito indicato dalla guida.",confidence:"guide-reported",sources:["https://www.keengamer.com/articles/guides/gta-6-all-story-mission-choices-and-consequences/"]}
        ],
        advice:{
          "best-ending":"Non scegliere in base all'idea che rifiutare salvi Raul: la guida consultata sostiene che in questa scena Raul muore in entrambi i casi. Verifica la scena e il contesto della tua versione prima di confermare.",
          "completion":"Questa scelta, secondo la guida consultata, non mantiene Raul in vita. Registra la decisione e continua a controllare gli obiettivi opzionali.",
          "preserve-people":"Attenzione: le informazioni consultate non supportano l'idea che questa scelta salvi Raul.",
          "explore":"Puoi scegliere liberamente; la fonte consultata descrive un esito uguale per la sopravvivenza di Raul.",
          "free":"La guida consultata indica che Raul muore in entrambi i casi, ma cambia chi spara."
        }
      }
    ],
    communityReports: [
      {
        id:"raul-hotel-seven-days",
        title:"Raul, attesa di sette giorni in hotel",
        claim:"Un giocatore ha riferito che dormire per sette giorni nella camera dell'hotel eviterebbe una lettera e farebbe comparire Raul direttamente nella hall.",
        status:"unverified-community-report",
        warning:"Non usare questo consiglio come percorso garantito: manca una riproduzione indipendente e una verifica del risultato.",
        source:"user-reported"
      }
    ]
  };
  const $ = id => document.getElementById(id);
  const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function renderOptions(){
    const goal=$("intelGoal"), mission=$("intelMission"), choice=$("intelChoice");
    if(!goal||!mission||!choice)return;
    goal.innerHTML=DB.objectives.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.label)+'</option>').join("");
    mission.innerHTML='<option value="">Seleziona il punto della storia</option>'+DB.checkpoints.map(c=>'<option value="'+esc(c.id)+'">Capitolo '+c.chapter+' · '+esc(c.mission)+' · '+esc(c.phase)+'</option>').join("");
    mission.addEventListener("change",renderChoices);
    goal.addEventListener("change",()=>{ if(mission.value) showAdvice(); });
    choice.addEventListener("change",showAdvice);
    const report=$("intelReports");
    if(report) report.innerHTML=DB.communityReports.map(r=>'<div class="intel-report"><b>'+esc(r.title)+'</b><p>'+esc(r.claim)+'</p><span class="intel-status">SEGNALAZIONE NON VERIFICATA</span><p>'+esc(r.warning)+'</p></div>').join("");
  }
  function renderChoices(){
    const c=DB.checkpoints.find(x=>x.id===$("intelMission").value);
    const choice=$("intelChoice");
    if(!choice)return;
    choice.innerHTML='<option value="">Seleziona la tua situazione</option>'+(c?c.choices.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.label)+'</option>').join(""):"");
    $("intelAdvice").innerHTML="Seleziona la scelta che stai valutando per ricevere il consiglio.";
  }
  function showAdvice(){
    const c=DB.checkpoints.find(x=>x.id===$("intelMission").value);
    if(!c||!$("intelChoice").value)return;
    const ch=c.choices.find(x=>x.id===$("intelChoice").value);
    const goal=$("intelGoal").value;
    const advice=c.advice[goal]||c.advice.free;
    const confidence=ch.confidence==="guide-reported"?"GUIDA SECONDARIA · DA CONFERMARE":"NON VERIFICATO";
    $("intelAdvice").innerHTML='<div class="intel-result"><span class="intel-status">'+confidence+'</span><h3>Conseguenza riportata</h3><p>'+esc(ch.outcome)+'</p><h3>Consiglio per il tuo obiettivo</h3><p>'+esc(advice)+'</p><p class="intel-small">Fonti: '+ch.sources.map(s=>'<a href="'+esc(s)+'" target="_blank" rel="noopener">apri guida</a>').join(" · ")+'</p></div>';
    const log={at:new Date().toISOString(),game:DB.game,checkpoint:c.id,goal,choice:ch.id,confidence:ch.confidence};
    try{const items=JSON.parse(localStorage.getItem("sevex6-intel-history")||"[]");items.push(log);localStorage.setItem("sevex6-intel-history",JSON.stringify(items.slice(-100)));}catch(e){}
  }
  function analyzePhoto(file){
    const status=$("intelPhotoStatus");
    if(!file){status.textContent="Nessuna immagine selezionata.";return;}
    status.textContent="Foto caricata localmente: "+file.name+". In questa prima versione non viene inviata a un servizio di visione artificiale. Seleziona manualmente missione e scelta qui sotto.";
  }
  document.addEventListener("DOMContentLoaded",()=>{
    renderOptions();
    const photo=$("intelPhoto");
    if(photo)photo.addEventListener("change",()=>analyzePhoto(photo.files[0]));
    const form=$("intelQuickForm");
    if(form)form.addEventListener("submit",e=>{e.preventDefault();showAdvice();});
  });
  window.SEVEX6Intelligence={database:DB,renderOptions,showAdvice};
})();
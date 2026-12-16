import { createWorkoutId, getSavedWorkouts, saveWorkouts, clearDraft, getLocalDateKey } from "./storage.js";
import { celebrateWorkout } from "./celebration.js";
import { getPersonalRecordData } from "./records.js";

const schedule = {
  0:{name:"Rest Day",exercises:[]},
  1:{name:"Upper A",exercises:["Machine Chest Press","Lat Pulldown","Seated Cable Row","Lateral Raise","Biceps Curl","Rope Triceps Pushdown"]},
  2:{name:"Lower A",exercises:["Hack Squat","Dumbbell Romanian Deadlift","Leg Press","Calf Raise"]},
  3:{name:"Push",exercises:["Machine Chest Press","Shoulder Press","Lateral Raise","Triceps Pushdown"]},
  4:{name:"Pull",exercises:["Lat Pulldown","Chest-Supported Dumbbell Row","Reverse Fly","Face Pull","Dumbbell Hammer Curl"]},
  5:{name:"Lower B",exercises:["Leg Press","Dumbbell Romanian Deadlift","Leg Extension","Calf Raise","Cable Crunch","Plank"]},
  6:{name:"Recovery Day",exercises:[]}
};

export function initializeGuidedWorkout(onManualEntry = () => {}) {
  let overlay, restScreen, countdown, completeScreen;
  let session=null, timerInterval=null, restInterval=null, restRemaining=0, paused=false;
  let activeExercise=0, activeSet=0, startedAt=0, elapsedBeforePause=0, timeLimit=60;
  let restEndsAt=0, restActive=false;
  let persistenceStatus = "interrupted";
  const ACTIVE_SESSION_KEY = "liftingAppActiveGuidedSession";
  let suppressRecoveryPrompt = false;
  const persistSession = () => {
    if (!session) return;
    try {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({
        session, activeExercise, activeSet, elapsedSeconds: elapsed(),
        restRemaining, restActive, restEndsAt, paused, status: persistenceStatus, savedAt: new Date().toISOString()
      }));
    } catch (error) { console.error("Could not persist guided session:", error); }
  };
  const clearPersistedSession = () => localStorage.removeItem(ACTIVE_SESSION_KEY);
  const readPersistedSession = () => {
    try {
      const value = JSON.parse(localStorage.getItem(ACTIVE_SESSION_KEY));
      return value?.session?.exercises?.length ? value : null;
    } catch { return null; }
  };

  const todayWorkout=()=>schedule[new Date().getDay()];
  const formatTime=seconds=>{const s=Math.max(0,Math.floor(seconds));return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;};
  const elapsed=()=>elapsedBeforePause+(startedAt?Math.floor((Date.now()-startedAt)/1000):0);
  const allSets=()=>session.exercises.reduce((n,e)=>n+(e.type==="cardio"?0:e.sets.length),0);
  const doneSets=()=>session.exercises.reduce((n,e)=>n+(e.type==="cardio"?0:e.sets.filter(s=>s.completed).length),0);
  const stopTimers=()=>{clearInterval(timerInterval);clearInterval(restInterval);timerInterval=null;restInterval=null;};

  function ensureUI(){
    if(overlay) return;
    overlay=document.createElement("div"); overlay.className="guided-overlay"; overlay.id="guided-workout";
    overlay.innerHTML=`<div class="guided-shell"><div class="guided-topbar"><button type="button" data-close>← Exit</button><span class="guided-label">LIFTIO SESSION</span><strong data-clock>00:00</strong></div><div data-content></div></div>`;
    restScreen=document.createElement("div"); restScreen.className="guided-rest-screen";
    restScreen.innerHTML=`<div class="guided-label">REST</div><div class="guided-timer" data-rest-clock>00:30</div><p class="guided-muted" data-rest-next>Prepare for your next set</p><div><button class="guided-primary" data-rest-skip>Skip Rest</button></div><button class="guided-secondary" data-rest-pause>Pause</button>`;
    countdown=document.createElement("div"); countdown.className="guided-countdown"; countdown.innerHTML=`<div class="guided-label">GET READY</div><div class="guided-count-number" data-count>3</div><p class="guided-muted">Your workout is about to begin</p>`;
    completeScreen=document.createElement("div"); completeScreen.className="guided-complete";
    document.body.append(overlay,restScreen,countdown,completeScreen);
    let hapticSwitch = document.getElementById("liftio-haptic-switch");
    if (!hapticSwitch) {
      hapticSwitch = document.createElement("input");
      hapticSwitch.type = "checkbox";
      hapticSwitch.setAttribute("switch", "");
      hapticSwitch.id = "liftio-haptic-switch";
      hapticSwitch.setAttribute("aria-hidden", "true");
      hapticSwitch.tabIndex = -1;
      hapticSwitch.style.cssText = "position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
      document.body.appendChild(hapticSwitch);
    }
    hapticSwitch.checked = false;
    hapticSwitch.addEventListener("change", () => {
      window.setTimeout(() => { hapticSwitch.checked = false; }, 100);
    });
    overlay.querySelector("[data-close]").addEventListener("click",exitSession);
    restScreen.querySelector("[data-rest-skip]").addEventListener("click",endRest);
    restScreen.querySelector("[data-rest-pause]").addEventListener("click",togglePause);
  }

  function openSetup(){
    if (readPersistedSession()) return;
    stopTimers();
    session=null;
    startedAt=0;
    elapsedBeforePause=0;
    restRemaining=0;restEndsAt=0;restActive=false;
    paused=false;
    timeLimit=45;
    ensureUI();
    completeScreen.classList.remove("active");
    completeScreen.innerHTML="";
    restScreen.classList.remove("active");
    countdown.classList.remove("active");
    const today=todayWorkout();
    const options=Object.entries(schedule).filter(([,w])=>w.exercises.length).map(([day,w])=>`<option value="${day}" ${w.name===today.name?"selected":""}>${w.name}${w.name===today.name?" · Today":""}</option>`).join("");
    overlay.querySelector("[data-content]").innerHTML=`
      <div class="guided-label">WORKOUT SETUP</div><h2 class="guided-title">Ready to train?</h2><p class="guided-muted">Choose your session. LIFTIO will guide you set by set.</p>
      <div class="guided-panel"><form class="guided-form" data-setup>
        <label for="guided-workout-choice">Workout</label><select id="guided-workout-choice" name="workout">${options}<option value="cardio">Cardio / Other</option></select>
        <label for="guided-time-choice">Available time</label><select id="guided-time-choice" name="time"><option value="30">30 minutes</option><option value="45" selected>45 minutes</option><option value="60">60 minutes</option><option value="75">75 minutes</option><option value="90">90 minutes</option></select>
        <div class="guided-rest-settings" data-rest-settings>
          <label class="guided-rest-enabled"><input type="checkbox" name="restEnabled"> Enable break timer</label>
          <label for="guided-rest-choice">Break duration</label>
          <select id="guided-rest-choice" name="rest" disabled><option value="20">20 seconds</option><option value="30" selected>30 seconds</option><option value="40">40 seconds</option><option value="60">60 seconds</option><option value="90">90 seconds</option><option value="120">2 minutes</option></select>
        </div>
        <button class="guided-primary" type="submit">Start Workout</button>
      </form><button type="button" class="guided-secondary guided-manual-entry" data-manual-entry>Log a Completed Workout</button></div><p class="guided-muted">Available time is a planning target, not a cutoff. You can finish at your own pace.</p>`;
    overlay.querySelector(".guided-topbar").hidden = true;
    overlay.classList.add("active");
    const restEnabled = overlay.querySelector('[name="restEnabled"]');
    const restChoice = overlay.querySelector('[name="rest"]');
    restChoice.disabled = !restEnabled.checked;
    restEnabled.addEventListener("change", () => { restChoice.disabled = !restEnabled.checked; });
    overlay.querySelector("[data-manual-entry]").addEventListener("click",()=>{
      const choices=Object.entries(schedule).filter(([,w])=>w.exercises.length);
      const choiceMarkup=choices.map(([day,w])=>`<button type="button" class="guided-secondary guided-manual-choice" data-manual-workout="${day}">${w.name}</button>`).join("");
      overlay.querySelector("[data-content]").innerHTML=`
        <div class="guided-label">MANUAL ENTRY</div>
        <h2 class="guided-title">Which workout are you logging?</h2>
        <p class="guided-muted">Choose a workout to open the original workout-entry screen.</p>
        <div class="guided-panel guided-manual-choices">${choiceMarkup}</div>
        <button type="button" class="guided-secondary guided-manual-back" data-manual-back>← Back</button>`;
      overlay.querySelectorAll("[data-manual-workout]").forEach(button=>{
        button.addEventListener("click",()=>{
          overlay.classList.remove("active");
          onManualEntry(button.dataset.manualWorkout);
        });
      });
      overlay.querySelector("[data-manual-back]").addEventListener("click",openSetup);
    });
    overlay.querySelector("[data-setup]").addEventListener("submit",e=>{
      e.preventDefault();const data=new FormData(e.currentTarget);const choice=data.get("workout");
      const workout=choice==="cardio"?{name:"Cardio / Other",exercises:["Cardio Session"]}:schedule[Number(choice)];
      session={name:workout.name,date:new Date().toISOString(),dateKey:getLocalDateKey(),restSeconds:data.get("restEnabled")==="on"?Number(data.get("rest")):0,timeLimit:Number(data.get("time")),exercises:workout.exercises.map(name=>({name,sets:Array.from({length:3},()=>({weight:"",reps:"",completed:false}))}))};
      timeLimit=session.timeLimit;activeExercise=0;activeSet=0;elapsedBeforePause=0;startedAt=0;persistenceStatus="interrupted";
      if(choice==="cardio"){session.exercises=[{name:"Cardio Session",sets:[{weight:"0",reps:"1",completed:false}]}];}
      persistSession();
      beginCountdown();
    });
  }

  function beginCountdown(){
    stopTimers(); startedAt=0; elapsedBeforePause=0; updateClock();
    overlay.classList.remove("active"); countdown.classList.add("active"); let n=3;
    const display=countdown.querySelector("[data-count]");display.textContent=n;
    const id=setInterval(()=>{n--;if(n<=0){clearInterval(id);countdown.classList.remove("active");startSession();}else display.textContent=n;},800);
  }

  function startSession(){overlay.querySelector(".guided-topbar").hidden=false;overlay.classList.add("active");startedAt=Date.now();timerInterval=setInterval(()=>{updateClock();persistSession();},1000);renderSession();persistSession();}
  function updateClock(){const el=overlay?.querySelector("[data-clock]");if(el)el.textContent=formatTime(elapsed());}

  function getExerciseRecommendation(exerciseName) {
    if (localStorage.getItem("liftioRecommendExercises") === "false") return null;
    const workouts = getSavedWorkouts().slice().sort((a,b) =>
      new Date(b.date || b.completedAt || 0) - new Date(a.date || a.completedAt || 0));
    for (const workout of workouts) {
      const match = (workout.exercises || []).find(item => item.name === exerciseName && item.type !== "cardio" && item.sets?.length);
      if (match) return { sets: match.sets };
    }
    return null;
  }

  function renderSession(){
    const content=overlay.querySelector("[data-content]");
    const current=session.exercises[activeExercise];
    const total=allSets(),done=doneSets();
    content.innerHTML=`<div class="guided-label">${session.name}</div><h2 class="guided-title">${current?.name||"Workout"}</h2>
      <div class="guided-stats"><span>Set ${done+1} of ${total}</span><span>${done} completed</span><span>${session.timeLimit} min target</span></div>
      <div class="guided-progress"><span style="width:${total?done/total*100:0}%"></span></div>
      <div data-exercises></div>
      <div class="guided-panel"><div class="guided-label">SESSION CONTROLS</div><p class="guided-muted">Your timer includes both lifting and rest periods.</p><button class="guided-secondary" data-add-cardio>+ Add Cardio</button><button class="guided-primary" data-finish>Finish Workout</button></div>`;
    const list=content.querySelector("[data-exercises]");
    session.exercises.forEach((exercise,i)=>{
      const card=document.createElement("div");card.className="guided-exercise"+(i===activeExercise?" guided-current":"");
      const expanded=i===activeExercise;
      if (exercise.type === "cardio") {
        card.innerHTML = `<div class="guided-exercise-head" role="button" tabindex="0"><div><h3>Cardio</h3><small>${exercise.completed ? "Completed" : "Optional cardio entry"}</small></div><span>${expanded?"−":"+"}</span></div>${expanded?'<div class="guided-exercise-body"><label class="guided-label">EQUIPMENT</label><select data-cardio-equipment><option>Treadmill</option><option>Elliptical</option><option>Step Climber</option></select><label class="guided-label" for="cardio-duration">DURATION (MINUTES)</label><input id="cardio-duration" data-cardio-duration type="number" min="1" max="600" step="1" placeholder="10"><button class="guided-primary" data-cardio-save></button><button type="button" class="guided-secondary" data-cardio-remove>Remove Cardio</button></div>':""}`;
        if (expanded) card.querySelector("[data-cardio-save]").textContent = exercise.completed ? "Update Cardio" : "Save Cardio";
        if (expanded) {
          const equipment = card.querySelector("[data-cardio-equipment]");
          const duration = card.querySelector("[data-cardio-duration]");
          duration.value = exercise.durationMinutes || "";
          equipment.value = exercise.equipment || "Treadmill";
          card.querySelector("[data-cardio-remove]").addEventListener("click", () => {
            if (!window.confirm("Remove this cardio entry?")) return;
            session.exercises.splice(i, 1);
            activeExercise = Math.max(0, Math.min(activeExercise, session.exercises.length - 1));
            persistSession(); renderSession();
          });
          card.querySelector("[data-cardio-save]").addEventListener("click", () => {
            const minutes = Number(duration.value);
            if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) { showMessage("Enter a cardio duration between 1 and 600 minutes."); return; }
            exercise.equipment = equipment.value;
            exercise.name = equipment.value;
            exercise.durationMinutes = minutes;
            exercise.completed = true;
            persistSession();
            renderSession();
          });
        }
      } else {
        card.innerHTML=`<div class="guided-exercise-head" role="button" tabindex="0"><div><h3>${exercise.name}</h3><small>${exercise.sets.filter(s=>s.completed).length}/${exercise.sets.length} sets complete</small></div><span>${expanded?"−":"+"}</span></div>${expanded?'<div class="guided-exercise-body"><div class="guided-label">WEIGHT (LB) · REPS</div><div data-sets></div></div>':""}`;
      }
      if(expanded && exercise.type !== "cardio"){
        const recommendation = getExerciseRecommendation(exercise.name);
        const rows=card.querySelector("[data-sets]");
        if (recommendation) {
          const previous = document.createElement("div");
          previous.className = "guided-recommendation";
          previous.textContent = "LAST SESSION · " + recommendation.sets.map(s => `${s.weight} lb × ${s.reps}`).join(" · ");
          rows.before(previous);
        }
        exercise.sets.forEach((set,j)=>{
          const row=document.createElement("div");row.className="guided-set-row"+(set.completed?" done":"");
          const suggested = recommendation?.sets?.[j] || recommendation?.sets?.[recommendation.sets.length - 1];
          row.innerHTML=`<span>Set ${j+1}</span><input type="number" min="0" step="0.5" placeholder="${suggested?.weight ?? "Weight"}" aria-label="Weight for set ${j+1}" value="${set.weight}"><input type="number" min="1" step="1" placeholder="${suggested?.reps ?? "Reps"}" aria-label="Reps for set ${j+1}" value="${set.reps}">`;
          const inputs=row.querySelectorAll("input");
          inputs[0].addEventListener("input",()=>{set.weight=inputs[0].value;persistSession();});
          inputs[1].addEventListener("input",()=>{set.reps=inputs[1].value;persistSession();});
          if(j===activeSet&&!set.completed){
            const btn=document.createElement("button");btn.className="guided-primary";btn.textContent="Complete Set";btn.style.gridColumn="2 / 4";
            btn.addEventListener("click",()=>{
              // Keep Android vibration inside the user gesture. Defer the DOM
              // rerender so iOS can finish the associated native switch action.
              try { if (typeof navigator.vibrate === "function") navigator.vibrate(18); } catch {}
              window.setTimeout(() => completeSet(i,j,row), 0);
            });
            const hapticLabel=document.createElement("label");
            hapticLabel.htmlFor="liftio-haptic-switch";
            hapticLabel.className="guided-haptic-label";
            hapticLabel.setAttribute("aria-hidden","true");
            btn.appendChild(hapticLabel);
            row.appendChild(btn);
          }else if(set.completed){const label=document.createElement("small");label.textContent="✓ Complete · editable";label.style.gridColumn="2 / 4";row.appendChild(label);}
          rows.appendChild(row);
        });
      }
      const head=card.querySelector(".guided-exercise-head");
      const toggle=()=>{if(i!==activeExercise){activeExercise=i;activeSet=exercise.type==="cardio"?0:exercise.sets.findIndex(s=>!s.completed);if(activeSet<0)activeSet=0;renderSession();}};
      head.addEventListener("click",toggle);head.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggle();}});
      list.appendChild(card);
    });
    content.querySelector("[data-add-cardio]").addEventListener("click", () => {
      session.exercises.push({type:"cardio",name:"Cardio",equipment:"Treadmill",durationMinutes:0,completed:false});
      activeExercise=session.exercises.length-1;
      activeSet=0;
      persistSession();
      renderSession();
    });
    const finishButton=content.querySelector("[data-finish]");
    finishButton.addEventListener("click",()=>finishSession(false,true));
    const finishHapticLabel=document.createElement("label");
    finishHapticLabel.htmlFor="liftio-haptic-switch";
    finishHapticLabel.className="guided-haptic-label";
    finishHapticLabel.setAttribute("aria-hidden","true");
    finishButton.appendChild(finishHapticLabel);
    updateClock();
  }

  function completeSet(exerciseIndex,setIndex,row){
    const inputs=row.querySelectorAll("input");const weight=inputs[0].value.trim();const reps=inputs[1].value.trim();
    if(!weight||!reps||!Number.isFinite(Number(weight))||!Number.isFinite(Number(reps))||Number(weight)<0||Number(reps)<=0||!Number.isInteger(Number(reps))){showMessage("Enter a valid weight and rep count.");return;}
    session.exercises[exerciseIndex].sets[setIndex]={weight:Number(weight),reps:Number(reps),completed:true};
    activeExercise=exerciseIndex;
    activeSet=session.exercises[exerciseIndex].sets.findIndex((s,index)=>index>setIndex&&!s.completed);
    if(activeSet<0) {
      const next=nextIncomplete(exerciseIndex+1);
      if(!next) {
        const pendingCardio=session.exercises.findIndex((item,index)=>index>exerciseIndex && item.type==="cardio" && !item.completed);
        if(pendingCardio>=0){activeExercise=pendingCardio;activeSet=0;persistSession();renderSession();return;}
        finishSession(true);return;
      }
      activeExercise=next.exercise;activeSet=next.set;
    }
    persistSession();
    renderSession();startRest();
  }
  function nextIncomplete(startIndex=0){
    for(let i=startIndex;i<session.exercises.length;i++) {
      const exercise=session.exercises[i];
      if(exercise.type==="cardio") continue;
      for(let j=0;j<exercise.sets.length;j++) if(!exercise.sets[j].completed) return {exercise:i,set:j};
    }
    return null;
  }
  function startRest(initialRemaining=session.restSeconds, initiallyPaused=false){
    clearInterval(restInterval);
    restRemaining=Math.max(0,Math.ceil(initialRemaining));
    if(restRemaining<=0){endRest();return;}
    restActive=true;
    paused=initiallyPaused;
    restEndsAt=paused?0:Date.now()+restRemaining*1000;
    persistSession();
    restScreen.querySelector("[data-rest-pause]").textContent=paused?"Resume":"Pause";
    restScreen.querySelector("[data-rest-next]").textContent=`Next: ${session.exercises[activeExercise].name} · Set ${activeSet+1}`;
    restScreen.classList.add("active");updateRestClock();
    restInterval=setInterval(()=>{
      if(paused)return;
      restRemaining=Math.max(0,Math.ceil((restEndsAt-Date.now())/1000));
      updateRestClock();
      if(restRemaining<=0)endRest();
    },250);
  }
  function updateRestClock(){restScreen.querySelector("[data-rest-clock]").textContent=formatTime(restRemaining);persistSession();}
  function endRest(){
    clearInterval(restInterval);restInterval=null;
    restRemaining=0;restEndsAt=0;restActive=false;paused=false;
    restScreen.classList.remove("active");
    renderSession();persistSession();
  }
  function togglePause(){
    if(!paused){
      if(restEndsAt)restRemaining=Math.max(0,Math.ceil((restEndsAt-Date.now())/1000));
      paused=true;restEndsAt=0;
      if(restRemaining<=0){endRest();return;}
    }else{
      paused=false;restEndsAt=Date.now()+restRemaining*1000;
    }
    restScreen.querySelector("[data-rest-pause]").textContent=paused?"Resume":"Pause";
    updateRestClock();
  }
  function showMessage(message){let el=overlay.querySelector("[data-inline-message]");if(!el){el=document.createElement("p");el.dataset.inlineMessage="true";el.className="guided-muted";overlay.querySelector("[data-content]").prepend(el);}el.textContent=message;}
  function finishSession(complete, celebrate = complete){
    stopTimers();restScreen.classList.remove("active");countdown.classList.remove("active");overlay.classList.remove("active");
    const exercises=session.exercises.map(e=>e.type==="cardio"
      ? (e.completed && e.durationMinutes>0 ? {name:e.name,type:"cardio",equipment:e.equipment,durationMinutes:e.durationMinutes,sets:[]} : null)
      : ({name:e.name,sets:e.sets.filter(s=>s.completed).map(s=>({weight:Number(s.weight)||0,reps:Number(s.reps)||1}))})).filter(e=>e && (e.type==="cardio" || e.sets.length));
    const durationSeconds=elapsed();
    if(!exercises.length){
      clearPersistedSession();
      completeScreen.innerHTML=`<h2>Session ended</h2><p class="guided-muted">No completed sets were saved.</p><button class="guided-primary guided-done-button" data-done>Return Home</button>`;
      completeScreen.classList.add("active");
      completeScreen.querySelector("[data-done]").addEventListener("click",()=>{completeScreen.classList.remove("active");session=null;clearPersistedSession();});
      return;
    }

    completeScreen.innerHTML=`
      <div class="guided-feedback-wrap">
        <div class="guided-label">SESSION COMPLETE</div>
        <div class="guided-completion-mark" aria-hidden="true">🏆</div>
        <h2>${complete?"Workout complete":"Session saved"}</h2>
        <div class="guided-total">${formatTime(durationSeconds)}</div>
        <p class="guided-muted">${doneSets()} sets completed across ${exercises.length} exercises.${exercises.some(e=>e.type==="cardio") ? " Cardio: " + exercises.filter(e=>e.type==="cardio").map(e=>e.name+" · "+e.durationMinutes+" min").join(", ") + "." : ""}</p>
        <div class="workout-feedback guided-feedback">
          <h3>How did this workout feel?</h3>
          <div class="difficulty-container">
            <div class="difficulty-heading"><label for="guided-difficulty">Difficulty</label><span id="guided-difficulty-value">Not rated</span></div>
            <input type="range" id="guided-difficulty" min="1" max="10" step="1" value="5" data-rated="false">
            <div class="difficulty-labels"><span>Very Easy</span><span>Moderate</span><span>Very Hard</span></div>
          </div>
          <div class="notes-container">
            <label for="guided-notes">Workout Notes</label>
            <textarea id="guided-notes" rows="3" placeholder="How did the workout go? Anything worth remembering?"></textarea>
          </div>
        </div>
        <button class="guided-primary" data-save>Save Workout</button>
        <p class="guided-muted">Difficulty and notes are optional.</p>
      </div>`;
    completeScreen.classList.add("active");
    if(celebrate) celebrateWorkout(complete, completeScreen);

    const slider=completeScreen.querySelector("#guided-difficulty");
    const valueDisplay=completeScreen.querySelector("#guided-difficulty-value");
    slider.addEventListener("input",()=>{
      slider.dataset.rated="true";
      const value=Number(slider.value);
      const label=value<=3?"Very Easy":value===4?"Easy":value<=6?"Moderate":value<=8?"Hard":"Very Hard";
      valueDisplay.textContent=`${value}/10 · ${label}`;
    });

    completeScreen.querySelector("[data-save]").addEventListener("click",()=>{
      const workouts=getSavedWorkouts();
      const workout={
        id:createWorkoutId(),name:session.name,date:session.date,completedAt:new Date().toISOString(),
        durationSeconds,exercises,
        difficulty:slider.dataset.rated==="true"?Number(slider.value):null,
        notes:completeScreen.querySelector("#guided-notes").value.trim()
      };
      const updated=[...workouts,workout];
      const {workoutPRs}=getPersonalRecordData(updated);
      const prs=workoutPRs.get(workout.id)||[];
      saveWorkouts(updated);clearDraft();clearPersistedSession();
      document.dispatchEvent(new Event("workouts-updated"));
      completeScreen.classList.remove("active");
      session=null;
      showExitToast(prs.length
        ? `Workout saved · ${prs.length} new personal record${prs.length===1?"":"s"}!`
        : "Workout saved successfully.");
      document.dispatchEvent(new Event("guided-session-saved"));
    });
  }
  function showExitToast(message){
    let toast=document.getElementById("guided-session-toast");
    if(!toast){
      toast=document.createElement("div");
      toast.id="guided-session-toast";
      toast.className="app-toast guided-session-toast";
      toast.setAttribute("role","status");
      toast.setAttribute("aria-live","polite");
      document.body.appendChild(toast);
    }
    toast.textContent=message;
    toast.classList.remove("show");
    void toast.offsetWidth;
    toast.classList.add("show");
    clearTimeout(toast.timeout);
    toast.timeout=setTimeout(()=>toast.classList.remove("show"),3000);
  }
  function exitSession(){
    if(!session){overlay.classList.remove("active");return;}
    if(restActive && !paused && restEndsAt) {
      restRemaining=Math.max(0,Math.ceil((restEndsAt-Date.now())/1000));
      if(restRemaining<=0){restRemaining=0;restEndsAt=0;restActive=false;}
    }
    stopTimers();
    elapsedBeforePause=elapsed();
    startedAt=0;
    if(!restActive) restScreen.classList.remove("active");
    countdown.classList.remove("active");
    completeScreen.classList.remove("active");
    persistSession();
    overlay.querySelector("[data-content]").innerHTML = `
      <div class="guided-label">LEAVE WORKOUT?</div>
      <h2 class="guided-title">Your session is still in progress.</h2>
      <p class="guided-muted">You can continue now, save your place for later, or discard this session.</p>
      <div class="guided-panel guided-exit-actions">
        <button class="guided-primary" data-continue>Continue Workout</button>
        <button class="guided-secondary" data-save-exit>Save &amp; Exit</button>
        <button class="guided-secondary guided-discard" data-discard>Discard Workout</button>
      </div>`;
    overlay.classList.add("active");
    overlay.querySelector("[data-continue]").addEventListener("click",()=>{
      overlay.classList.add("active");
      startedAt=Date.now();
      timerInterval=setInterval(()=>{updateClock();persistSession();},1000);
      renderSession();
      if(restActive && restRemaining>0)startRest(restRemaining, paused);
      else { restRemaining=0;restEndsAt=0;restActive=false;paused=false;restScreen.classList.remove("active");persistSession(); }
    });
    overlay.querySelector("[data-save-exit]").addEventListener("click",()=>{
      elapsedBeforePause=elapsed();startedAt=0;persistenceStatus="saved";persistSession();
      overlay.classList.remove("active");
      suppressRecoveryPrompt=true;
      showExitToast("Workout saved. You can resume it from the homepage.");
      document.dispatchEvent(new Event("guided-session-saved"));
    });
    overlay.querySelector("[data-discard]").addEventListener("click",()=>{
      overlay.querySelector("[data-content]").innerHTML = `
        <div class="guided-label">CONFIRM DISCARD</div>
        <h2 class="guided-title">Are you sure you want to discard your workout?</h2>
        <p class="guided-muted">Your current session and its progress will be permanently discarded.</p>
        <div class="guided-panel guided-exit-actions">
          <button type="button" class="guided-secondary" data-cancel-discard>Keep Workout</button>
          <button type="button" class="guided-primary guided-discard" data-confirm-discard>Discard Workout</button>
        </div>`;
      overlay.querySelector("[data-cancel-discard]").addEventListener("click",()=>{
        overlay.classList.add("active");
        startedAt=Date.now();
        timerInterval=setInterval(()=>{updateClock();persistSession();},1000);
        renderSession();
        if(restActive && restRemaining>0)startRest(restRemaining, paused);
        else { restRemaining=0;restEndsAt=0;restActive=false;paused=false;restScreen.classList.remove("active");persistSession(); }
      });
      overlay.querySelector("[data-confirm-discard]").addEventListener("click",()=>{
        clearPersistedSession();session=null;startedAt=0;elapsedBeforePause=0;restRemaining=0;restEndsAt=0;restActive=false;persistenceStatus="interrupted";
        overlay.classList.remove("active");suppressRecoveryPrompt=true;
        showExitToast("Unfinished workout discarded.");
        document.dispatchEvent(new Event("guided-session-discarded"));
      });
    });
  }

  function resumeSavedSession(){
    const saved=readPersistedSession();
    if(!saved) return false;
    stopTimers();
    session=saved.session;
    persistenceStatus="interrupted";
    activeExercise=Math.min(saved.activeExercise||0,session.exercises.length-1);
    activeSet=saved.activeSet||0;
    elapsedBeforePause=saved.elapsedSeconds||0;
    startedAt=Date.now();
    restActive=!!saved.restActive;
    paused=!!saved.paused;
    restRemaining=restActive
      ? (paused ? Math.max(0,saved.restRemaining||0)
        : saved.restEndsAt ? Math.max(0,Math.ceil((saved.restEndsAt-Date.now())/1000))
        : Math.max(0,saved.restRemaining||0))
      : 0;
    restEndsAt=0;
    if(restRemaining<=0){restRemaining=0;restActive=false;paused=false;}
    timeLimit=session.timeLimit||45;
    ensureUI();
    completeScreen.classList.remove("active");
    countdown.classList.remove("active");
    overlay.classList.add("active");
    renderSession();
    timerInterval=setInterval(()=>{updateClock();persistSession();},1000);
    if(restActive && restRemaining>0)startRest(restRemaining, paused);
    else { restRemaining=0;restEndsAt=0;restActive=false;paused=false;restScreen.classList.remove("active"); }
    persistSession();
    document.dispatchEvent(new Event("guided-session-resumed"));
    return true;
  }
  openSetup.resumeSavedSession=resumeSavedSession;
  openSetup.hasSavedSession=()=>!!readPersistedSession();
  openSetup.isSavedSession=()=>readPersistedSession()?.status==="saved";
  openSetup.getSavedSessionSummary=()=>{
    const saved=readPersistedSession();
    return saved?.status==="saved" ? {
      name:saved.session.name,
      elapsedSeconds:saved.elapsedSeconds||0,
      completedSets:saved.session.exercises.reduce((n,e)=>n+e.sets.filter(s=>s.completed).length,0),
      totalSets:saved.session.exercises.reduce((n,e)=>n+e.sets.length,0)
    } : null;
  };
  openSetup.shouldPromptForRecovery=()=>!suppressRecoveryPrompt&&!!readPersistedSession()&&readPersistedSession().status!=="saved";
  openSetup.dismissRecoveryPrompt=()=>{suppressRecoveryPrompt=true;};
  openSetup.discardSavedSession=()=>{
    clearPersistedSession();
    session=null;startedAt=0;elapsedBeforePause=0;restRemaining=0;restEndsAt=0;restActive=false;
    persistenceStatus="interrupted";
    suppressRecoveryPrompt=true;
    document.dispatchEvent(new Event("guided-session-discarded"));
  };
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")persistSession();});
  window.addEventListener("pagehide",persistSession);
  return openSetup;
}

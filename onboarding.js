import { getSavedWorkouts } from "./storage.js";
import { getSession, supabase } from "./cloud.js";

const COMPLETE_KEY = "liftioOnboardingComplete";
const slides = [
  { eyebrow:"WELCOME TO LIFTIO", title:"Your training, organized.", body:"LIFTIO helps you plan workouts, record your sets, and see how your training develops over time.", note:"A simple place to keep your training moving forward." },
  { eyebrow:"BUILT AROUND YOUR ROUTINE", title:"Everything in one place.", body:"Your Dashboard gives you the daily overview. Start a guided workout, review your history, and follow your progress from the navigation bar.", note:"You can explore every section at your own pace." },
  { eyebrow:"YOUR DATA, YOUR CHOICE", title:"Keep your progress with you.", body:"Create an account to sync workout history and preferences across devices. You can also keep using LIFTIO as a guest.", note:"An account is encouraged, never required." }
];
let overlay;
let current = 0;
function finish() {
  localStorage.setItem(COMPLETE_KEY, "true");
  overlay?.classList.remove("active");
  getSession().then(session => {
    if (session?.user) supabase.auth.updateUser({ data:{ liftio_onboarding_complete:true } });
  }).catch(error => console.warn("Could not save onboarding state:",error));
}
function render() {
  const content = overlay.querySelector(".onboarding-content");
  const dots = slides.map((slide,index)=>`<span class="${index<=current?"active":""}"></span>`).join("");
  const slide = slides[current];
  content.innerHTML = `
    <div class="onboarding-brand">LIFTIO</div>
    <p class="eyebrow">${slide.eyebrow}</p>
    <h2>${slide.title}</h2>
    <p>${slide.body}</p>
    <p>${slide.note}</p>
    <div class="onboarding-progress" aria-label="Step ${current+1} of ${slides.length}">${dots}</div>
    <div class="onboarding-actions">
      ${current>0?'<button type="button" class="secondary-button" data-back>Back</button>':'<span></span>'}
      <button type="button" class="primary-button onboarding-continue" data-next>${current===slides.length-1?"Continue":"Continue"}</button>
    </div>
    <button type="button" class="onboarding-skip" data-skip>Skip introduction</button>`;
  content.querySelector("[data-back]")?.addEventListener("click",()=>{current=Math.max(0,current-1);render();});
  content.querySelector("[data-next]")?.addEventListener("click",()=>{if(current<slides.length-1){current++;render();}else renderAccountChoices();});
  content.querySelector("[data-skip]")?.addEventListener("click",renderAccountChoices);
}
function renderAccountChoices() {
  const content=overlay.querySelector(".onboarding-content");
  content.innerHTML=`
    <div class="onboarding-brand">LIFTIO</div>
    <p class="eyebrow">GET STARTED</p>
    <h2>How would you like to continue?</h2>
    <p>An account keeps your workouts and preferences synced across devices. Guest mode works without signing up.</p>
    <div class="onboarding-account-actions">
      <button type="button" class="primary-button" data-create>Create an account</button>
      <button type="button" class="secondary-button" data-signin>Sign in</button>
      <button type="button" class="secondary-button" data-guest>Continue as guest</button>
    </div>`;
  content.querySelector("[data-create]").addEventListener("click",()=>{finish();document.dispatchEvent(new Event("liftio-open-account"));});
  content.querySelector("[data-signin]").addEventListener("click",()=>{finish();document.dispatchEvent(new Event("liftio-open-account"));});
  content.querySelector("[data-guest]").addEventListener("click",finish);
}
export async function initializeOnboarding() {
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user && localStorage.getItem(COMPLETE_KEY) === "true" && session.user.user_metadata?.liftio_onboarding_complete !== true) {
      supabase.auth.updateUser({ data:{ liftio_onboarding_complete:true } });
    }
  });
  try {
    const session=await getSession();
    if(session?.user || localStorage.getItem(COMPLETE_KEY)==="true" || getSavedWorkouts().length>0) {
      localStorage.setItem(COMPLETE_KEY,"true");
      if(session?.user && session.user.user_metadata?.liftio_onboarding_complete!==true) {
        supabase.auth.updateUser({data:{liftio_onboarding_complete:true}});
      }
      return;
    }
  } catch(error) { console.warn("Onboarding eligibility check failed:",error); }
  overlay=document.createElement("div");
  overlay.className="onboarding-overlay";
  overlay.innerHTML='<section class="onboarding-card" role="dialog" aria-modal="true" aria-label="LIFTIO introduction"><div class="onboarding-content"></div></section>';
  document.body.append(overlay);
  current=0;
  render();
  overlay.classList.add("active");
}

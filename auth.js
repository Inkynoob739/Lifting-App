import { supabase, syncCloudData, getSession } from "./cloud.js";
import { initializeCloudSync } from "./cloud.js";

function setMessage(message, type = "") {
  const element = document.getElementById("account-message");
  if (!element) return;
  element.textContent = message;
  element.dataset.type = type;
}

function renderSignedOut() {
  const panel = document.getElementById("account-panel");
  if (!panel) return;
  panel.innerHTML = `
    <div class="account-heading">
      <h2>LIFTIO Account</h2>
      <p>Sign in to keep your workout history and active draft synced across devices.</p>
    </div>
    <form id="account-auth-form" class="account-form">
      <label for="account-email">Email</label>
      <input id="account-email" type="email" autocomplete="email" required placeholder="you@example.com">
      <label for="account-password">Password</label>
      <input id="account-password" type="password" autocomplete="current-password" required minlength="6" placeholder="At least 6 characters">
      <div class="account-actions">
        <button class="primary-button" type="submit" id="account-login">Sign In</button>
        <button class="secondary-button" type="button" id="account-signup">Create Account</button>
      </div>
    </form>
    <div class="account-divider"><span>OR</span></div>
    <button class="google-signin-button" id="account-google" type="button">
      <span class="google-mark" aria-hidden="true">G</span> Continue with Google
    </button>
    <p class="account-note">If email confirmation is enabled, check your inbox after creating an account.</p>
    <p id="account-message" class="account-message" role="status"></p>
    <div id="account-sync-status" class="account-sync-status">Sign in to sync your workouts.</div>
  `;

  const form = document.getElementById("account-auth-form");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    const button = document.getElementById("account-login");
    button.disabled = true;
    setMessage("Signing in…");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    button.disabled = false;
    if (error) setMessage(error.message, "error");
  });

  document.getElementById("account-signup").addEventListener("click", async () => {
    const email = document.getElementById("account-email").value.trim();
    const password = document.getElementById("account-password").value;
    if (!email || password.length < 6) {
      setMessage("Enter a valid email and a password of at least 6 characters.", "error");
      return;
    }
    setMessage("Creating your account…");
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.href.split("#")[0] }
    });
    if (error) setMessage(error.message, "error");
    else setMessage("Account created. Check your email for a confirmation link.", "success");
  });

  document.getElementById("account-google").addEventListener("click", async () => {
    setMessage("Opening Google sign-in…");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.href.split("#")[0] }
    });
    if (error) setMessage(error.message, "error");
  });
}

function renderSignedIn(user) {
  const panel = document.getElementById("account-panel");
  if (!panel) return;
  panel.innerHTML = `
    <div class="account-heading">
      <h2>LIFTIO Account</h2>
      <p class="account-email"></p>
    </div>
    <div class="account-cloud-card">
      <span class="cloud-status-dot" aria-hidden="true"></span>
      <div>
        <strong>Cloud sync enabled</strong>
        <p>Your workouts and active draft sync to this account.</p>
      </div>
    </div>
    <button class="primary-button account-sync-button" id="account-sync-now" type="button">Sync Now</button>
    <button class="secondary-button account-signout-button" id="account-signout" type="button">Sign Out</button>
    <p id="account-message" class="account-message" role="status"></p>
    <div id="account-sync-status" class="account-sync-status">Preparing sync…</div>
  `;
  panel.querySelector(".account-email").textContent = user.email || "Signed in with Google";
  document.getElementById("account-sync-now").addEventListener("click", syncCloudData);
  document.getElementById("account-signout").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message, "error");
  });
}

export async function initializeAuth() {
  const settings = document.getElementById("settings-section");
  if (!settings || document.getElementById("account-panel")) return;

  const panel = document.createElement("section");
  panel.id = "account-panel";
  panel.className = "account-panel";
  (document.getElementById("settings-account") || settings).appendChild(panel);

  initializeCloudSync();

  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      renderSignedIn(session.user);
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") {
        setTimeout(syncCloudData, 0);
      }
    } else {
      renderSignedOut();
    }
  });

  try {
    const session = await getSession();
    if (session?.user) renderSignedIn(session.user);
    else renderSignedOut();
  } catch (error) {
    renderSignedOut();
    setMessage(error.message || "Could not check sign-in status.", "error");
  }

  window.addEventListener("beforeunload", () => subscription.unsubscribe());
}
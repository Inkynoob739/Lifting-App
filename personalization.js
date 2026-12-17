import { supabase, getSession } from "./cloud.js";

const KEY = "liftioPersonalization";
const defaults = { displayName: "", accountName: "", greetingEnabled: true, messageEnabled: true };
function readLocal() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { ...defaults }; }
}
function paint(settings) {
  const name = document.getElementById("display-name-setting");
  const greeting = document.getElementById("greeting-enabled-setting");
  const message = document.getElementById("greeting-message-setting");
  if (name) name.value = settings.displayName || "";
  if (greeting) greeting.checked = settings.greetingEnabled !== false;
  if (message) message.checked = settings.messageEnabled !== false;
}
async function persist(settings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
  document.dispatchEvent(new Event("personalization-updated"));
  const status = document.getElementById("personalization-status");
  try {
    const session = await getSession();
    if (session?.user) {
      const { error } = await supabase.auth.updateUser({ data: {
        liftio_display_name: settings.displayName,
        liftio_greeting_enabled: settings.greetingEnabled,
        liftio_message_enabled: settings.messageEnabled
      }});
      if (error) throw error;
      if (status) status.textContent = "Preferences saved and synced to your account.";
    } else if (status) status.textContent = "Preferences saved on this device.";
  } catch (error) {
    console.warn("Personalization cloud save failed:", error);
    if (status) status.textContent = "Saved on this device. Cloud sync could not be completed.";
  }
}
export async function initializePersonalization() {
  let settings = readLocal();
  try {
    const session = await getSession();
    const metadata = session?.user?.user_metadata || {};
    if (session?.user) {
      settings.accountName = metadata.full_name || metadata.name || "";
      const hasCloudSettings = ["liftio_display_name","liftio_greeting_enabled","liftio_message_enabled"].some(key => metadata[key] !== undefined);
      if (hasCloudSettings) {
        settings = {
          displayName: metadata.liftio_display_name ?? settings.displayName,
          accountName: metadata.full_name || metadata.name || "",
          greetingEnabled: metadata.liftio_greeting_enabled ?? settings.greetingEnabled,
          messageEnabled: metadata.liftio_message_enabled ?? settings.messageEnabled
        };
        localStorage.setItem(KEY, JSON.stringify(settings));
      }
    }
  } catch (error) { console.warn("Could not load account personalization:", error); }
  paint(settings);
  document.dispatchEvent(new Event("refresh-dashboard"));
  const name = document.getElementById("display-name-setting");
  const greeting = document.getElementById("greeting-enabled-setting");
  const message = document.getElementById("greeting-message-setting");
  const update = () => {
    settings = {
      displayName: name?.value.trim().slice(0,32) || "",
      accountName: settings.accountName || "",
      greetingEnabled: greeting?.checked !== false,
      messageEnabled: message?.checked !== false
    };
    persist(settings);
  };
  name?.addEventListener("change", update);
  greeting?.addEventListener("change", update);
  message?.addEventListener("change", update);
  document.addEventListener("personalization-updated", () => {
    const event = new Event("refresh-dashboard");
    document.dispatchEvent(event);
  });
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user) {
      const metadata = session.user.user_metadata || {};
      if (metadata.liftio_display_name !== undefined) {
        settings = {
          displayName: metadata.liftio_display_name || "",
          accountName: metadata.full_name || metadata.name || "",
          greetingEnabled: metadata.liftio_greeting_enabled !== false,
          messageEnabled: metadata.liftio_message_enabled !== false
        };
        localStorage.setItem(KEY, JSON.stringify(settings));
        paint(settings);
        document.dispatchEvent(new Event("refresh-dashboard"));
      } else {
        persist(settings);
      }
    }
  });
}

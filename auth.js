/* STUDYQUEST AUTHENTICATION */
"use strict";

const SUPABASE_URL = "https://uqnukoagguiktizmwfqs.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_01r732JFuT9wrZP2DQECPA_yzZW2Wv9";

let studyQuestUser = null;
let studyQuestIsAdmin = false;
let authMode = "login";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "login";
  const signup = authMode === "signup";
  document.getElementById("loginTab").classList.toggle("active", !signup);
  document.getElementById("signupTab").classList.toggle("active", signup);
  document.getElementById("nameLabel").classList.toggle("hidden", !signup);
  document.getElementById("authName").classList.toggle("hidden", !signup);
  document.getElementById("authName").required = signup;
  document.getElementById("authPassword").autocomplete = signup ? "new-password" : "current-password";
  document.getElementById("authSubmit").textContent = signup ? "Create Account" : "Login";
  setAuthMessage("");
}

function setAuthMessage(message, type = "") {
  const el = document.getElementById("authMessage");
  if (!el) return;
  el.textContent = message;
  el.className = "auth-message" + (type ? " " + type : "");
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  const name = document.getElementById("authName").value.trim();
  const button = document.getElementById("authSubmit");
  button.disabled = true;
  setAuthMessage(authMode === "signup" ? "Creating your account..." : "Logging in...");

  try {
    if (authMode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { username: name } }
      });
      if (error) throw error;
      if (data.session) {
        setAuthMessage("Account created. Welcome to StudyQuest!", "success");
      } else {
        setAuthMode("login");
        setAuthMessage("Account created! Verify your email, then log in.", "success");
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setAuthMessage("Login successful!", "success");
    }
  } catch (error) {
    setAuthMessage(error.message || "Something went wrong. Please try again.", "error");
  } finally {
    button.disabled = false;
  }
}

async function showStudyQuestApp(user) {
  studyQuestUser = user;
  const name = user.user_metadata?.username || user.email?.split("@")[0] || "Student";
  document.getElementById("profileName").textContent = name;
  document.getElementById("profileEmail").textContent = user.email || "";
  document.getElementById("authScreen").style.display = "none";
  document.getElementById("studyApp").style.display = "block";

  try {
    const { data, error } = await supabaseClient.rpc("is_admin");
    studyQuestIsAdmin = !error && data === true;
  } catch (error) {
    studyQuestIsAdmin = false;
  }
  document.body.dataset.role = studyQuestIsAdmin ? "admin" : "user";
}

function showStudyQuestLogin() {
  studyQuestUser = null;
  studyQuestIsAdmin = false;
  document.getElementById("studyApp").style.display = "none";
  document.getElementById("authScreen").style.display = "flex";
}

async function studyQuestSignOut() {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    alert("Sign out failed: " + error.message);
    return;
  }
  showStudyQuestLogin();
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("authForm").addEventListener("submit", handleAuthSubmit);
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session?.user) showStudyQuestApp(session.user);
    else showStudyQuestLogin();
  });
  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      setAuthMessage("Could not check login: " + error.message, "error");
      showStudyQuestLogin();
    } else if (data.session?.user) {
      showStudyQuestApp(data.session.user);
    } else {
      showStudyQuestLogin();
    }
  });
});

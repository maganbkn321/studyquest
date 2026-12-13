/* STUDYQUEST ADMIN PANEL */
"use strict";

let adminSubjects = [];
let adminEditingId = null;

function adminMessage(message, type = "") {
  const el = document.getElementById("adminMessage");
  if (!el) return;
  el.textContent = message;
  el.className = "admin-message" + (type ? " " + type : "");
}

async function showAdminPanel() {
  if (!studyQuestUser || !studyQuestIsAdmin) {
    alert("Admin access required.");
    return;
  }
  if (typeof showScreen === "function") showScreen("adminScreen");
  await loadAdminSubjects();
  await loadAdminQuestions();
}

async function loadAdminSubjects() {
  const select = document.getElementById("adminSubject");
  if (!select) return;
  select.innerHTML = '<option value="">Loading...</option>';
  const { data, error } = await supabaseClient
    .from("subjects")
    .select("id,name,slug")
    .eq("is_active", true)
    .order("name");
  if (error) {
    select.innerHTML = '<option value="">Could not load subjects</option>';
    adminMessage(error.message, "error");
    return;
  }
  adminSubjects = data || [];
  select.innerHTML = '<option value="">Select subject</option>' +
    adminSubjects.map(s => '<option value="' + s.id + '">' + escapeHTML(s.name) + '</option>').join("");
}

async function loadAdminQuestions() {
  const list = document.getElementById("adminQuestionList");
  if (!list) return;
  if (!studyQuestUser || !studyQuestIsAdmin) {
    list.textContent = "Admin access required.";
    return;
  }
  list.textContent = "Loading questions...";
  const { data, error } = await supabaseClient
    .from("questions")
    .select("id,subject_id,topic,question,options,correct_index,explanation,difficulty,is_published,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    list.textContent = "Could not load questions: " + error.message;
    return;
  }
  const rows = data || [];
  const published = rows.filter(q => q.is_published).length;
  document.getElementById("adminTotalQuestions").textContent = rows.length;
  document.getElementById("adminPublishedQuestions").textContent = published;
  if (!rows.length) {
    list.textContent = "No questions yet. Add your first question above.";
    return;
  }
  list.innerHTML = rows.map(q => {
    const subject = adminSubjects.find(s => Number(s.id) === Number(q.subject_id));
    const status = q.is_published ? '<span class="admin-status published">Published</span>' : '<span class="admin-status">Draft</span>';
    return '<article class="admin-question-item">' +
      '<div class="admin-question-meta"><span>' + escapeHTML(subject ? subject.name : "Subject") + '</span><span>•</span><span>' + escapeHTML(q.topic) + '</span>' + status + '</div>' +
      '<h4>' + escapeHTML(q.question) + '</h4>' +
      '<div class="admin-question-meta">Correct: ' + escapeHTML((q.options || [])[q.correct_index] || "—") + ' · ' + escapeHTML(q.difficulty || "medium") + '</div>' +
      '<div class="admin-question-actions"><button type="button" onclick="editAdminQuestion(' + q.id + ')">✏️ Edit</button><button type="button" class="delete" onclick="deleteAdminQuestion(' + q.id + ')">🗑️ Delete</button></div>' +
      '</article>';
  }).join("");
  window.adminQuestionCache = rows;
}

function resetAdminForm() {
  adminEditingId = null;
  document.getElementById("adminQuestionForm").reset();
  document.getElementById("adminFormTitle").textContent = "➕ Add New Question";
  document.getElementById("adminSaveButton").textContent = "Save Question";
  document.getElementById("adminCancelEdit").style.display = "none";
  adminMessage("");
}

function editAdminQuestion(id) {
  const q = (window.adminQuestionCache || []).find(item => Number(item.id) === Number(id));
  if (!q) return;
  adminEditingId = q.id;
  document.getElementById("adminSubject").value = q.subject_id;
  document.getElementById("adminTopic").value = q.topic || "";
  document.getElementById("adminQuestion").value = q.question || "";
  (q.options || []).forEach((value, i) => {
    const input = document.getElementById("adminOption" + i);
    if (input) input.value = value;
  });
  document.getElementById("adminCorrect").value = String(q.correct_index);
  document.getElementById("adminExplanation").value = q.explanation || "";
  document.getElementById("adminDifficulty").value = q.difficulty || "medium";
  document.getElementById("adminPublish").checked = !!q.is_published;
  document.getElementById("adminFormTitle").textContent = "✏️ Edit Question #" + q.id;
  document.getElementById("adminSaveButton").textContent = "Update Question";
  document.getElementById("adminCancelEdit").style.display = "block";
  adminMessage("Editing question #" + q.id);
  document.getElementById("adminQuestionForm").scrollIntoView({ behavior: "smooth", block: "start" });
}

async function saveAdminQuestion(event) {
  event.preventDefault();
  if (!studyQuestUser || !studyQuestIsAdmin) {
    adminMessage("Admin access required.", "error");
    return;
  }
  const subjectId = Number(document.getElementById("adminSubject").value);
  const topic = document.getElementById("adminTopic").value.trim();
  const question = document.getElementById("adminQuestion").value.trim();
  const options = [0,1,2,3].map(i => document.getElementById("adminOption" + i).value.trim());
  if (!subjectId || !topic || !question || options.some(v => !v)) {
    adminMessage("Please fill all required fields.", "error");
    return;
  }
  const payload = {
    subject_id: subjectId,
    topic,
    question,
    options,
    correct_index: Number(document.getElementById("adminCorrect").value),
    explanation: document.getElementById("adminExplanation").value.trim(),
    difficulty: document.getElementById("adminDifficulty").value,
    is_published: document.getElementById("adminPublish").checked
  };
  const button = document.getElementById("adminSaveButton");
  button.disabled = true;
  adminMessage(adminEditingId ? "Updating..." : "Saving...");
  try {
    const result = adminEditingId
      ? await supabaseClient.from("questions").update(payload).eq("id", adminEditingId).select()
      : await supabaseClient.from("questions").insert(payload).select();
    if (result.error) throw result.error;
    if (!result.data || !result.data.length) throw new Error("No row changed. Check admin database permissions.");
    adminMessage(adminEditingId ? "Question updated successfully!" : "Question saved successfully!", "success");
    resetAdminForm();
    await loadAdminQuestions();
  } catch (error) {
    adminMessage(error.message || "Could not save question.", "error");
  } finally {
    button.disabled = false;
  }
}

async function deleteAdminQuestion(id) {
  if (!studyQuestUser || !studyQuestIsAdmin) return alert("Admin access required.");
  if (!confirm("Delete this question permanently?")) return;
  const { data, error } = await supabaseClient.from("questions").delete().eq("id", id).select("id");
  if (error) {
    alert("Delete failed: " + error.message);
    return;
  }
  if (!data || !data.length) {
    alert("No question deleted. Check admin permissions.");
    return;
  }
  if (Number(adminEditingId) === Number(id)) resetAdminForm();
  await loadAdminQuestions();
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("adminQuestionForm");
  if (form) form.addEventListener("submit", saveAdminQuestion);
});

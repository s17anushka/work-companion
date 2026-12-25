const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

// Every request says which list it is for
const fetch = (url, options = {}) => window.fetch(url, {
  ...options,
  headers: { ...options.headers, "X-List-Code": localStorage.getItem("listCode") || "" }
});

export async function sendText(text) {
  const response = await fetch(`${API}/api/text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text })
  });
  if (!response.ok) throw new Error((await response.json()).detail || "Request failed");
  return response.json();
}

export async function getTasks() {
  const response = await fetch(`${API}/api/tasks`);
  if (!response.ok) throw new Error("Could not load tasks");
  return response.json();
}

export async function saveTask(task) {
  const response = await fetch(`${API}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(task)
  });
  if (!response.ok) throw new Error("Could not save task");
  return response.json();
}

export async function toggleTask(id) {
  const response = await fetch(`${API}/api/tasks/${id}/complete`, { method: "PATCH" });
  if (!response.ok) throw new Error("Could not update task");
  return response.json();
}

export async function sendVoice(blob) {
  const form = new FormData();
  form.append("audio", blob, blob.type.includes("mp4") ? "voice.mp4" : "voice.webm");
  const response = await fetch(`${API}/api/voice`, { method: "POST", body: form });
  if (!response.ok) throw new Error((await response.json()).detail || "Request failed");
  return response.json();
}

export async function getSpeech(text) {
  const response = await fetch(`${API}/api/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text })
  });
  if (!response.ok) throw new Error((await response.json()).detail || "Request failed");
  return response.json();
}
async function request(path, options) {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) throw new Error((await response.json()).detail || "Request failed");
  return response.json();
}
export const deleteTask = id => request(`/api/tasks/${id}`, { method: "DELETE" });
export const getPlan = () => request("/api/plan");
export const getSteps = text => request("/api/steps", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text })
});
export const updateTask = (id, task) => request(`/api/tasks/${id}`, {
  method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(task)
});
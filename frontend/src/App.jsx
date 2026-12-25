import { useEffect, useRef, useState } from "react";
import { Mic, Send, CheckCircle2, Circle, Sparkles, ListTodo, LoaderCircle } from "lucide-react";
import { sendText, sendVoice, getSpeech, getTasks, saveTask, toggleTask, deleteTask, getPlan, getSteps } from "./api";

export default function App() {
  const [input, setInput] = useState("");
  const [tasks, setTasks] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const recorder = useRef(null);
  const [added, setAdded] = useState([]);
  useEffect(() => { setAdded([]); }, [result]);

  async function refresh() {
    try { setTasks(await getTasks()); } catch { /* backend may still be starting */ }
  }

  useEffect(() => { refresh(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!input.trim()) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const data = await sendText(input.trim());
      setResult(data.result);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally { setBusy(false); }
  }

  async function toggleMic() {
    if (recorder.current?.state === "recording") return recorder.current.stop();
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks = [];
      let timer;
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = async () => {
        clearTimeout(timer);
        stream.getTracks().forEach(t => t.stop());
        setRecording(false); setBusy(true); setResult(null);
        try {
          const data = await sendVoice(new Blob(chunks, { type: rec.mimeType }));
          setInput(data.transcript);
          setResult(data.result);
        } catch (err) { setError(err.message); }
        finally { setBusy(false); }
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      timer = setTimeout(() => rec.state === "recording" && rec.stop(), 29000);
    } catch { setError("Mic start nahi hua. Permission check karo."); }
  }

  async function listen(text) {
    setError("");
    try {
      const { audio } = await getSpeech(text);
      await new Audio(`data:audio/wav;base64,${audio}`).play();
    } catch (err) { setError(err.message); }
  }

  async function confirmTask(task) {
    try {
      await saveTask({
        title: task.title,
        description: task.description || "",
        category: task.category || "Personal",
        priority: task.priority || "medium",
        deadline_text: task.deadline_text || null,
        due_date: /^\d{4}-\d{2}-\d{2}$/.test(task.due_date) ? task.due_date : null
      });
      setAdded(list => [...list, task]);
      await refresh();
    } catch (err) { setError(err.message); }
  }

  async function markDone(id) {
    try {
      await toggleTask(id);
      await refresh();
    } catch (err) { setError(err.message); }
  }

  async function addManual() {
    const title = input.trim().slice(0, 240);
    if (!title) return;
    try {
      await saveTask({ title });
      setInput("");
      await refresh();
    } catch (err) { setError(err.message); }
  }

  async function askAI(call) {
    setBusy(true); setError(""); setResult(null);
    try {
      setResult(await call());
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function remove(id) {
    if (!window.confirm("Yeh task delete karein?")) return;
    try { await deleteTask(id); await refresh(); }
    catch (err) { setError(err.message); }
  }

  const today = new Date().toLocaleDateString("en-CA");
  const groups = [
    ["Overdue", t => !t.completed && t.due_date && t.due_date < today],
    ["Aaj", t => !t.completed && t.due_date === today],
    ["Aage", t => !t.completed && t.due_date > today],
    ["Bina date", t => !t.completed && !t.due_date],
    ["Ho gaya", t => t.completed]
  ];

  const pending = tasks.filter(t => !t.completed).length;

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">k</span><span>kaamsaathi</span></div>
        <span className="language">हिंदी · Hinglish</span>
      </header>

      <section className="hero">
        <div className="eyebrow"><Sparkles size={15}/> YOUR EVERYDAY SAATHI</div>
        <h1>Namaste! Aaj<br/><em>kya karna hai?</em></h1>
        <p>Bas apni baat batao. Main use chhote, manageable kaamon mein badal dunga.</p>

        <form className="composer" onSubmit={handleSubmit}>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Jaise: kal assignment submit karna hai aur mummy ko call bhi..."
            rows={3}
          />
          <div className="composer-bottom">
            <button type="button" onClick={toggleMic} disabled={busy}>
              <Mic size={14}/> {recording ? "Stop" : "Bolo"}
            </button>
            <button type="button" className="save" onClick={addManual} disabled={busy || recording || !input.trim()}>+ Add</button>
            <button disabled={busy || recording || !input.trim()} aria-label="Send request">
              {busy ? <LoaderCircle className="spin" size={18}/> : <Send size={18}/>}
              {busy ? "Soch raha hoon..." : "Plan my tasks"}
            </button>
          </div>
        </form>

        {error && <div className="error">{error}</div>}
        {result && (
          <div className="result-card">
            <div className="result-heading"><Sparkles size={17}/> KaamSaathi says</div>
            <p>{result.reply || "Maine tumhari baat samajhne ki koshish ki hai."}</p>
            {result.reply && <button type="button" className="save" onClick={() => listen(result.reply)}>🔊 Suno</button>}
            {result.tasks?.length > 0 && <>
              <h3>Yeh tasks mile:</h3>
              {result.tasks.map((task, i) => (
                <div className="suggested" key={i}>
                  <div><strong>{task.title}</strong><small>{task.category} · {task.priority} · {task.deadline_text || "No deadline set"}</small></div>
                  <button className="save" disabled={added.includes(task)} onClick={() => confirmTask(task)}>{added.includes(task) ? "Added ✓" : "Add task"}</button>
                </div>
              ))}
            </>}
          </div>
        )}
      </section>

      <section className="tasks-section">
        <div className="section-title">
          <div><div className="eyebrow">YOUR SPACE</div><h2><ListTodo size={22}/> My tasks</h2></div>
          <span className="count">{pending} pending</span>
        </div>
        {pending > 0 && <button type="button" className="save" disabled={busy} onClick={() => askAI(getPlan)}>Aaj kya karun?</button>}
        {tasks.length === 0 ? (
          <div className="empty"><div className="empty-icon"><ListTodo size={24}/></div><strong>Abhi koi task nahi hai</strong><span>Upar apna pehla kaam batao.</span></div>
        ) : groups.map(([label, match]) => {
          const list = tasks.filter(match);
          return list.length > 0 && <div key={label}>
            <h3>{label}</h3>
            {list.map(task => (
              <div key={task.id}>
                <button className={`task-row ${task.completed ? "done" : ""}`} onClick={() => markDone(task.id)}>
                  {task.completed ? <CheckCircle2 size={21}/> : <Circle size={21}/>}
                  <span className="task-copy">
                    <strong>{task.title}</strong>
                    {task.description && <small>{task.description}</small>}
                    <small>{task.category} · {task.priority} · {task.due_date || task.deadline_text || "No deadline"}</small>
                  </span>
                  <span className="task-action">{task.completed ? "Done" : "Mark done"}</span>
                </button>
                <div className="task-tools">
                  {!task.completed && <button type="button" className="save" disabled={busy} onClick={() => askAI(() => getSteps(task.title))}>Chhote steps banao</button>}
                  <button type="button" className="save" onClick={() => remove(task.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>;
        })}
      </section>
      <footer>Made with care in India · Powered by Sarvam AI</footer>
    </main>
  );
}
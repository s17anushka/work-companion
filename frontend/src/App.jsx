import { useEffect, useRef, useState } from "react";
import { Mic, Send, CheckCircle2, Circle, Sparkles, ListTodo, LoaderCircle } from "lucide-react";
import { sendText, sendVoice, getSpeech, getTasks, saveTask, toggleTask } from "./api";

export default function App() {
  const [input, setInput] = useState("");
  const [tasks, setTasks] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const recorder = useRef(null);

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
        deadline_text: task.deadline_text || null
      });
      await refresh();
    } catch (err) { setError(err.message); }
  }

  async function markDone(id) {
    try {
      await toggleTask(id);
      await refresh();
    } catch (err) { setError(err.message); }
  }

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
                  <button className="save" onClick={() => confirmTask(task)}>Add task</button>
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
        {tasks.length === 0 ? (
          <div className="empty"><div className="empty-icon"><ListTodo size={24}/></div><strong>Abhi koi task nahi hai</strong><span>Upar apna pehla kaam batao.</span></div>
        ) : tasks.map(task => (
          <button className={`task-row ${task.completed ? "done" : ""}`} key={task.id} onClick={() => markDone(task.id)}>
            {task.completed ? <CheckCircle2 size={21}/> : <Circle size={21}/>}
            <span className="task-copy"><strong>{task.title}</strong><small>{task.category} · {task.deadline_text || "No deadline"}</small></span>
            <span className="task-action">{task.completed ? "Done" : "Mark done"}</span>
          </button>
        ))}
      </section>
      <footer>Made with care in India · Powered by Sarvam AI</footer>
    </main>
  );
}
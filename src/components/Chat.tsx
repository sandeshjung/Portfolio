import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ask, isAI, type Reply } from '../lib/chat.ts';
import { loadIndex, loadVectors } from '../lib/search-client.ts';

interface Turn { question: string; reply: Reply | null; partial: string }

const STARTERS = ['What is Sandesh working on now?', 'Has he built RAG systems in production?', 'What did he do with Nepali language models?'];

/** make emails and web addresses in an answer clickable */
function linked(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s)]+[^\s).,]|[\w.+-]+@[\w-]+\.[\w.]*\w)/g).map((part, i) =>
    i % 2 ? <a key={i} href={part.includes('@') && !part.startsWith('http') ? `mailto:${part}` : part}>{part}</a> : part);
}

/** a small bot whose head is a speech bubble and whose antenna is a star */
function BotLogo({ size }: { size: number }) {
  return (
    <svg className="bot" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path className="bot-star" d="M24 1.5L25.7 6.3L30.5 8L25.7 9.7L24 14.5L22.3 9.7L17.5 8L22.3 6.3Z" />
      <path className="bot-head" d="M15 15H33A9 9 0 0 1 42 24V29A9 9 0 0 1 33 38H22L13.5 45V37.9A9 9 0 0 1 6 29V24A9 9 0 0 1 15 15Z" />
      <g className="bot-eyes"><circle cx="17.5" cy="25" r="3" /><circle cx="30.5" cy="25" r="3" /></g>
      <path className="bot-smile" d="M19.5 31.2Q24 34.4 28.5 31.2" />
    </svg>
  );
}

export default function Chat() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const busy = turns.at(-1)?.reply === null;

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    loadIndex().then(loadVectors).catch(() => {});
  }, [open]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [turns, open]);

  const close = () => { setOpen(false); opener.current?.focus(); };

  const send = async (question: string) => {
    question = question.trim();
    if (!question || busy) return;
    setDraft('');
    const earlier = turns.map((t) => t.question);
    const update = (change: Partial<Turn>) => setTurns((all) => all.map((t, i) => (i === all.length - 1 ? { ...t, ...change } : t)));
    setTurns((all) => [...all, { question, reply: null, partial: '' }]);
    try {
      update({ reply: await ask(question, earlier, (partial) => update({ partial })) });
    } catch {
      update({ reply: { text: 'I could not load the site’s content. Check your connection and ask again.', sources: [], quoted: false } });
    }
    input.current?.focus();
  };

  return (
    <div className="chat" onKeyDown={(e) => { if (e.key === 'Escape' && open) close(); }}>
      <button ref={opener} className="chat-open" type="button" aria-expanded={open} aria-controls="chat-panel" aria-label={open ? 'Close chat' : 'Ask about Sandesh'} title={open ? undefined : 'Ask about Sandesh'} onClick={() => (open ? close() : setOpen(true))}>
        {open ? <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg> : <BotLogo size={42} />}
      </button>
      {open && (
        <section className="chat-panel" id="chat-panel" aria-label="Ask about Sandesh">
          <div className="chat-log" ref={log} role="log" tabIndex={0} aria-label="Conversation">
            <div className="chat-intro">
              <BotLogo size={48} />
              <h2>Ask about Sandesh</h2>
              <p>{isAI ? 'I’m an AI that answers from this site only: jobs, projects, skills and articles.' : 'I find the answer in this site’s own text: jobs, projects, skills and articles.'}</p>
            </div>
            {turns.length === 0 && (
              <ul className="chat-starters">
                {STARTERS.map((s) => <li key={s}><button type="button" onClick={() => send(s)}>{s}</button></li>)}
              </ul>
            )}
            {turns.map((t, i) => (
              <div className="chat-turn" key={i}>
                <p className="chat-question">{t.question}</p>
                {t.reply || t.partial ? (
                  <div className="chat-answer">
                    {t.reply?.note && <p className="chat-note">{t.reply.note}</p>}
                    {t.reply?.quoted ? <blockquote>{t.reply.text}</blockquote> : <p>{linked(t.reply?.text ?? t.partial)}</p>}
                    {t.reply && t.reply.sources.length > 0 && (
                      <ul className="chat-sources" aria-label="Related parts of the site">
                        {t.reply.sources.map((s) => <li key={s.href + s.title}><a href={s.href}>{s.title}</a></li>)}
                      </ul>
                    )}
                  </div>
                ) : (
                  <svg className="chat-wait" viewBox="0 0 84 28" width="84" height="28" role="img" aria-label="Looking for an answer">
                    <path pathLength="1" d="M6 20L24 8L42 18L60 6L78 16" />
                    {[[6, 20], [24, 8], [42, 18], [60, 6], [78, 16]].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="3" style={{ animationDelay: `${k * 0.22}s` }} />)}
                  </svg>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(draft); }}>
            <label htmlFor="chat-q" className="sr-only">Your question about Sandesh</label>
            <input id="chat-q" ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={300} autoComplete="off" enterKeyHint="send" placeholder="Ask about jobs, projects, skills" />
            <button type="submit" disabled={busy || !draft.trim()}>Ask</button>
          </form>
          {isAI && <p className="chat-fine">Answers can be wrong. Questions are sent to Cloudflare to be answered.</p>}
        </section>
      )}
    </div>
  );
}

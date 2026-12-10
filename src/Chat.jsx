import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Keyboard from './Keyboard';
import { METHOD, MESSAGES, DRAFT, report } from './settings';

// Splits text into visible characters, so an emoji like 🏴‍☠️ is deleted as one.
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

const SAMPLE_MESSAGES = [
  { from: 'them', text: 'hey are we still on for dinner tonight?' },
  { from: 'them', text: 'i booked the table for 7 🍝' },
];

export default function Chat({ profile, onEditProfile }) {
  const [messages, setMessages] = useState(MESSAGES ?? SAMPLE_MESSAGES);
  const [draft, setDraft] = useState(DRAFT);
  // While styling: the part of the draft being restyled, and the style so far.
  // Shape: { start, end } plus, depending on the method,
  //   emoji: picks: [{ emoji, count }]
  //   list:  tone: 'Friendly'
  //   typed: instruction: 'more sorry' ('' while it is still being written)
  // or null when not styling.
  const [styling, setStyling] = useState(null);
  // Claude's answer for the current style: { rewrite } (plus readings for emoji), or { error }, or null while waiting.
  const [preview, setPreview] = useState(null);
  // Each applied style, so it can be undone: { before, after, start, end, label }.
  const [applied, setApplied] = useState([]);

  const inputRef = useRef(null);
  const listRef = useRef(null);
  const selectAfterRender = useRef(null); // [start, end] to select once the input re-renders

  // Grow the input with its text, and restore the cursor/selection after edits.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
    if (selectAfterRender.current) {
      if (document.activeElement !== input) input.focus({ preventScroll: true });
      input.setSelectionRange(...selectAfterRender.current);
      selectAfterRender.current = null;
    }
  }, [draft, styling]);

  useEffect(() => {
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  // Ask Claude for a preview whenever the style changes. The short wait means
  // tapping 😭 three times quickly sends one request, not three.
  useEffect(() => {
    if (!styling || styling.instruction === '') return; // typed: nothing to send until Go
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/restyle', {
          method: 'POST',
          body: JSON.stringify({ method: METHOD, profile, messages, draft, ...styling }),
          signal: request.signal,
        });
        const data = await res.json();
        setPreview(res.ok ? data : { error: data.error });
        if (res.ok) report({ type: 'preview' });
      } catch (error) {
        if (error.name !== 'AbortError') setPreview({ error: error.message });
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      request.abort(); // the style changed, so this answer is no longer wanted
    };
  }, [styling]);

  // ---- Typing ----

  function replaceRange(start, end, text) {
    setDraft(draft.slice(0, start) + text + draft.slice(end));
    selectAfterRender.current = [start + text.length, start + text.length];
  }

  function type(text) {
    const { selectionStart, selectionEnd } = inputRef.current;
    replaceRange(selectionStart, selectionEnd, text);
  }

  function backspace() {
    const { selectionStart: start, selectionEnd: end } = inputRef.current;
    if (start !== end) return replaceRange(start, end, '');
    const lastChar = [...segmenter.segment(draft.slice(0, start))].at(-1);
    if (lastChar) replaceRange(start - lastChar.segment.length, start, '');
  }

  function send() {
    if (!draft.trim()) return;
    setMessages([...messages, { from: 'me', text: draft.trim() }]);
    setDraft('');
    report({ type: 'send', text: draft.trim() });
  }

  // ---- Styling ----

  // Every change to the style throws away the old preview.
  function updateStyling(next) {
    setStyling(next);
    setPreview(null);
    if (next) report({ type: 'style' });
  }

  // The first style fixes what gets restyled: the selected text,
  // or the whole message if nothing is selected. After that:
  //   emoji: each tap adds one (😭 three times = stronger)
  //   list:  a new tone replaces the old one
  //   typed: the instruction is set when they tap Go
  function addStyle(value) {
    if (!draft.trim()) return;
    let target = styling;
    if (!target) {
      const { selectionStart: start, selectionEnd: end } = inputRef.current;
      target = start === end ? { start: 0, end: draft.length } : { start, end };
    }
    if (METHOD === 'list') return updateStyling({ ...target, tone: value });
    if (METHOD === 'typed') return updateStyling({ ...target, instruction: value });

    const picks = target.picks ?? [];
    const existing = picks.find((p) => p.emoji === value);
    updateStyling({
      ...target,
      picks: existing
        ? picks.map((p) => (p === existing ? { ...p, count: p.count + 1 } : p))
        : [...picks, { emoji: value, count: 1 }],
    });
  }

  // Tapping a picked emoji in the tray takes one away: ×3 → ×2 → ×1 → removed.
  function removeStyle(emoji) {
    const picks = styling.picks
      .map((p) => (p.emoji === emoji ? { ...p, count: p.count - 1 } : p))
      .filter((p) => p.count > 0);
    picks.length ? updateStyling({ ...styling, picks }) : cancelStyling();
  }

  function cancelStyling() {
    selectAfterRender.current = [styling.start, styling.end]; // give the selection back
    updateStyling(null);
  }

  function applyStyling() {
    const { start, end } = styling;
    const after = draft.slice(0, start) + preview.rewrite + draft.slice(end);
    const label = styleLabel(styling);
    setApplied([...applied, { before: draft, after, start, end, label }]);
    replaceRange(start, end, preview.rewrite);
    updateStyling(null);
    report({ type: 'apply', style: label, text: after });
  }

  // Undo is offered only while the text is exactly what the last style produced,
  // so it never throws away something the user typed afterwards.
  const lastApplied = applied.at(-1);
  const canUndo = !styling && lastApplied?.after === draft;

  function undo() {
    setDraft(lastApplied.before);
    selectAfterRender.current = [lastApplied.start, lastApplied.end]; // reselect the original words
    setApplied(applied.slice(0, -1));
  }

  return (
    <div className="chat">
      <header className="chat-header">
        <span className="back">‹</span>
        <div className="contact">
          <div className="avatar">A</div>
          Alex ›
        </div>
        {profile ? (
          <button className="profile-btn" onClick={onEditProfile}>👤 {profile.age}</button>
        ) : (
          <span className="profile-btn" />
        )}
      </header>

      <div className="messages" ref={listRef}>
        <div className="timestamp">Today 9:38 PM</div>
        {messages.map((m, i) => (
          <div key={i} className={`bubble ${m.from}`}>{m.text}</div>
        ))}
      </div>

      <div className="composer">
        <button className="plus" aria-label="Add" />
        <div className="field">
          {styling ? (
            // Read-only while styling: the highlighted part shows Claude's preview once it arrives.
            <div className="input">
              {draft.slice(0, styling.start)}
              <mark className={!preview && styling.instruction !== '' ? 'waiting' : ''}>
                {preview?.rewrite ?? draft.slice(styling.start, styling.end)}
              </mark>
              {draft.slice(styling.end)}
            </div>
          ) : (
            <textarea
              ref={inputRef}
              className="input"
              rows={1}
              inputMode="none" // hides the phone's own keyboard; we draw ours
              placeholder="Message"
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
          )}
          {draft.trim() && !styling && <button className="send" onClick={send}>↑</button>}
        </div>
      </div>

      {styling && (
        <div className="tray">
          <div className="picks">
            {styling.picks?.map(({ emoji, count }, i) => (
              <button key={emoji} className="chip" title="Tap to remove one" onClick={() => removeStyle(emoji)}>
                <span>{emoji}{count > 1 && <sup>×{count}</sup>}</span>
                {/* How Claude read this emoji for this user */}
                <small>{preview?.readings?.[i]?.meaning ?? '…'}</small>
              </button>
            ))}
            {styling.tone && <span className="chip tone">{styling.tone}</span>}
            {preview?.error && <span className="tray-error">Couldn't restyle. Try again.</span>}
          </div>
          <button className="round cancel" onClick={cancelStyling}>✕</button>
          <button className="round apply" disabled={!preview?.rewrite} onClick={applyStyling}>✓</button>
        </div>
      )}

      {canUndo && (
        <div className="tray">
          <span className="applied">Applied {lastApplied.label}</span>
          <button className="undo" onClick={undo}>↩︎ Undo</button>
        </div>
      )}

      <Keyboard
        onType={type}
        onBackspace={backspace}
        onStyle={addStyle}
        canStyle={draft.trim() !== ''}
        styling={styling !== null}
      />
    </div>
  );
}

// How a style is named in the Undo strip: "💀×3 😭", "Friendly", or "“more sorry”".
function styleLabel({ picks, tone, instruction }) {
  if (picks) return picks.map((p) => p.emoji + (p.count > 1 ? `×${p.count}` : '')).join(' ');
  return tone ?? `“${instruction}”`;
}

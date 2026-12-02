import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Keyboard from './Keyboard';

// Splits text into visible characters, so an emoji like 🏴‍☠️ is deleted as one.
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export default function Chat({ profile, onEditProfile }) {
  const [messages, setMessages] = useState([
    { from: 'them', text: 'hey are we still on for dinner tonight?' },
    { from: 'them', text: 'i booked the table for 7 🍝' },
  ]);
  const [draft, setDraft] = useState('');
  // While styling: the part of the draft being restyled, and the emoji picked so far.
  // Shape: { start, end, picks: [{ emoji, count }] }, or null when not styling.
  const [styling, setStyling] = useState(null);
  // Claude's answer for the current picks: { readings, rewrite }, or { error }, or null while waiting.
  const [preview, setPreview] = useState(null);
  // Each applied style, so it can be undone: { before, after, start, end, picks }.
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

  // Ask Claude for a preview whenever the picks change. The short wait means
  // tapping 😭 three times quickly sends one request, not three.
  useEffect(() => {
    if (!styling) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/restyle', {
          method: 'POST',
          body: JSON.stringify({ profile, messages, draft, ...styling }),
          signal: request.signal,
        });
        const data = await res.json();
        setPreview(res.ok ? data : { error: data.error });
      } catch (error) {
        if (error.name !== 'AbortError') setPreview({ error: error.message });
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      request.abort(); // the picks changed, so this answer is no longer wanted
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
  }

  // ---- Styling with emoji ----

  // Every change to the picks throws away the old preview.
  function updateStyling(next) {
    setStyling(next);
    setPreview(null);
  }

  // The first style emoji fixes what gets restyled: the selected text,
  // or the whole message if nothing is selected. Tapping again adds to the count.
  function addStyle(emoji) {
    if (!draft.trim()) return;
    let target = styling;
    if (!target) {
      const { selectionStart: start, selectionEnd: end } = inputRef.current;
      target = start === end ? { start: 0, end: draft.length, picks: [] } : { start, end, picks: [] };
    }
    const existing = target.picks.find((p) => p.emoji === emoji);
    const picks = existing
      ? target.picks.map((p) => (p === existing ? { ...p, count: p.count + 1 } : p))
      : [...target.picks, { emoji, count: 1 }];
    updateStyling({ ...target, picks });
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
    const { start, end, picks } = styling;
    const after = draft.slice(0, start) + preview.rewrite + draft.slice(end);
    setApplied([...applied, { before: draft, after, start, end, picks }]);
    replaceRange(start, end, preview.rewrite);
    updateStyling(null);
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
        <button className="profile-btn" onClick={onEditProfile}>👤 {profile.age}</button>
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
              <mark className={preview ? '' : 'waiting'}>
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
            {styling.picks.map(({ emoji, count }, i) => (
              <button key={emoji} className="chip" title="Tap to remove one" onClick={() => removeStyle(emoji)}>
                <span>{emoji}{count > 1 && <sup>×{count}</sup>}</span>
                {/* How Claude read this emoji for this user */}
                <small>{preview?.readings?.[i]?.meaning ?? '…'}</small>
              </button>
            ))}
            {preview?.error && <span className="tray-error">Couldn't restyle. Try again.</span>}
          </div>
          <button className="round cancel" onClick={cancelStyling}>✕</button>
          <button className="round apply" disabled={!preview?.rewrite} onClick={applyStyling}>✓</button>
        </div>
      )}

      {canUndo && (
        <div className="tray">
          <span className="applied">
            Applied {lastApplied.picks.map((p) => p.emoji + (p.count > 1 ? `×${p.count}` : '')).join(' ')}
          </span>
          <button className="undo" onClick={undo}>↩︎ Undo</button>
        </div>
      )}

      <Keyboard
        onType={type}
        onBackspace={backspace}
        onStyle={addStyle}
        canStyle={draft.trim() !== ''}
        locked={styling !== null}
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
import EmojiPicker, { Categories } from 'emoji-picker-react';
import { METHOD } from './settings';

// The ✨ row already shows recent emoji, so hide the picker's own "Frequently Used"
// section. It also pushed the grid down after the first pick, so taps missed.
const PICKER_CATEGORIES = Object.values(Categories).filter(
  (c) => c !== Categories.SUGGESTED && c !== Categories.CUSTOM,
);

const LETTERS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const NUMBERS = ['1234567890', '-/:;()$&@"', ".,?!'"];

// What the ✨ row starts with: the four examples from the project proposal
// (💼 formal, ✍️ creative, 💪 encouraging, 🤩 excited), plus the four emoji from the
// onboarding check, whose meaning differs most between age groups.
const STARTER_EMOJI = ['💼', '✍️', '💪', '🤩', '😭', '💀', '🙂', '👍'];

// The 'list' method: one fixed tone at a time, like the tone buttons in today's
// phone keyboards and writing tools (Apple, Gboard, Samsung, WhatsApp).
const TONES = ['Friendly', 'Professional', 'Casual', 'Funny', 'Supportive', 'Excited'];

// Keys act the moment a finger touches them, like a real keyboard, instead of on
// release. On phones this removes the tap delay and lets two thumbs type at once.
const press = (action) => ({
  onPointerDown: (e) => {
    e.preventDefault(); // also keeps the text field focused
    action();
  },
});

// Modes: 'abc' letters, '123' numbers, 'emoji' types emoji,
// 'style' = emoji picker opened from the ✨ row's + button (picking adds a style).
export default function Keyboard({ onType, onBackspace, onStyle, canStyle, styling }) {
  const [mode, setMode] = useState('abc');
  const [shift, setShift] = useState(false);
  // The ✨ row: emoji picked from the full picker move to the front.
  const [styleRow, setStyleRow] = useState(STARTER_EMOJI);
  const showPicker = mode === 'emoji' || mode === 'style';
  const rows = mode === '123' ? NUMBERS : LETTERS;

  // The 'typed' method: while styling, the keys write the instruction instead of the message.
  const [instruction, setInstruction] = useState('');
  const writing = METHOD === 'typed' && styling;
  const type = writing ? (text) => setInstruction(instruction + text) : onType;
  const backspace = writing ? () => setInstruction(Array.from(instruction).slice(0, -1).join('')) : onBackspace;
  const submit = () => instruction.trim() && onStyle(instruction.trim());

  useEffect(() => {
    if (!styling) setInstruction(''); // each new style starts with an empty box
  }, [styling]);

  function typeKey(char) {
    type(shift ? char.toUpperCase() : char);
    setShift(false);
  }

  function pickEmoji(emoji) {
    mode === 'style' ? onStyle(emoji) : type(emoji);
    setStyleRow([emoji, ...styleRow.filter((e) => e !== emoji)].slice(0, 10));
  }

  const key = (char) => (
    <button key={char} className="key" {...press(() => typeKey(char))}>
      {shift ? char.toUpperCase() : char}
    </button>
  );

  return (
    // preventDefault stops buttons from stealing focus, so the text selection survives.
    // Text boxes (the typed instruction, the emoji search) still take focus when tapped.
    // While styling, the keys are greyed out, except when they are needed to write a typed instruction.
    <div
      className={`keyboard ${styling && !writing && mode !== 'style' ? 'locked' : ''}`}
      onMouseDown={(e) => e.target.tagName !== 'INPUT' && e.preventDefault()}
    >
      <div className={`style-row ${canStyle ? '' : 'disabled'}`}>
        <span className="sparkle">✨</span>

        {METHOD === 'emoji' && (
          <>
            {styleRow.map((emoji) => (
              <button key={emoji} onClick={() => onStyle(emoji)}>{emoji}</button>
            ))}
            <button className="more" aria-label="More emoji" onClick={() => setMode(mode === 'style' ? 'abc' : 'style')} />
          </>
        )}

        {METHOD === 'list' &&
          TONES.map((tone) => (
            <button key={tone} className="tone" onClick={() => onStyle(tone)}>{tone}</button>
          ))}

        {METHOD === 'typed' && (
          <>
            <input
              className="instruction"
              inputMode="none" // our keyboard types here, not the phone's
              placeholder="Describe how it should sound"
              value={instruction}
              onFocus={() => !styling && onStyle('')} // tapping the box starts styling
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
            <button className="go" disabled={!instruction.trim()} onClick={submit}>Go</button>
          </>
        )}
      </div>

      <div className={`keys ${mode}`}>
        {showPicker ? (
          <EmojiPicker
            className="picker"
            width="100%"
            height={160}
            onEmojiClick={(data) => pickEmoji(data.emoji)}
            categories={PICKER_CATEGORIES}
            autoFocusSearch={false} // on phones, focusing it would pop up the phone's own keyboard
            skinTonesDisabled
            previewConfig={{ showPreview: false }}
          />
        ) : (
          <>
            <div className="row">{[...rows[0]].map(key)}</div>
            <div className="row">{[...rows[1]].map(key)}</div>
            <div className="row">
              {mode === 'abc' && (
                <button className={`key fn ${shift ? 'on' : ''}`} {...press(() => setShift(!shift))}>⇧</button>
              )}
              {[...rows[2]].map(key)}
              <button className="key fn" {...press(backspace)}>⌫</button>
            </div>
          </>
        )}

        <div className="row">
          <button className="key fn" {...press(() => setMode(mode === 'abc' ? '123' : 'abc'))}>
            {mode === 'abc' ? '123' : 'ABC'}
          </button>
          {mode === 'style' ? (
            <span className="style-hint">Tap an emoji to add it as a style</span>
          ) : (
            <>
              {!showPicker && <button className="key fn" {...press(() => setMode('emoji'))}>😀</button>}
              <button className="key space" {...press(() => type(' '))}>space</button>
              {showPicker ? (
                <button className="key fn" {...press(backspace)}>⌫</button>
              ) : (
                <button className="key fn return" {...press(writing ? submit : () => onType('\n'))}>return</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

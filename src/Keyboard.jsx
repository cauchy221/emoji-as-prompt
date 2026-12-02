import { useState } from 'react';
import EmojiPicker, { Categories } from 'emoji-picker-react';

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
export default function Keyboard({ onType, onBackspace, onStyle, canStyle, locked }) {
  const [mode, setMode] = useState('abc');
  const [shift, setShift] = useState(false);
  // The ✨ row: emoji picked from the full picker move to the front.
  const [styleRow, setStyleRow] = useState(STARTER_EMOJI);
  const showPicker = mode === 'emoji' || mode === 'style';
  const rows = mode === '123' ? NUMBERS : LETTERS;

  function typeKey(char) {
    onType(shift ? char.toUpperCase() : char);
    setShift(false);
  }

  function pickEmoji(emoji) {
    mode === 'style' ? onStyle(emoji) : onType(emoji);
    setStyleRow([emoji, ...styleRow.filter((e) => e !== emoji)].slice(0, 10));
  }

  const key = (char) => (
    <button key={char} className="key" {...press(() => typeKey(char))}>
      {shift ? char.toUpperCase() : char}
    </button>
  );

  return (
    // preventDefault stops buttons from stealing focus, so the text selection survives.
    <div
      className={`keyboard ${locked && mode !== 'style' ? 'locked' : ''}`}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className={`style-row ${canStyle ? '' : 'disabled'}`}>
        <span className="sparkle">✨</span>
        {styleRow.map((emoji) => (
          <button key={emoji} onClick={() => onStyle(emoji)}>{emoji}</button>
        ))}
        <button className="more" aria-label="More emoji" onClick={() => setMode(mode === 'style' ? 'abc' : 'style')} />
      </div>

      <div className={`keys ${mode}`}>
        {showPicker ? (
          <EmojiPicker
            className="picker"
            width="100%"
            height={160}
            onEmojiClick={(data) => pickEmoji(data.emoji)}
            categories={PICKER_CATEGORIES}
            searchDisabled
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
              <button className="key fn" {...press(onBackspace)}>⌫</button>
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
              <button className="key space" {...press(() => onType(' '))}>space</button>
              {showPicker ? (
                <button className="key fn" {...press(onBackspace)}>⌫</button>
              ) : (
                <button className="key fn return" {...press(() => onType('\n'))}>return</button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

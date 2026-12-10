import { useState } from 'react';

const AGES = ['Under 18', '18–24', '25–34', '35–44', '45–54', '55+'];
const LANGUAGES = ['English', '中文', 'Español', 'Français', '日本語', '한국어'];

// Emoji whose meaning differs a lot between people and age groups.
const EMOJI_CHECK = {
  '💀': ['Laughing hard', 'Death or danger', 'Creepy'],
  '🙂': ['Friendly', 'Passive-aggressive', 'Awkward'],
  '😭': ['Really sad', 'Laughing so hard', 'Overwhelmed'],
  '👍': ['Sounds great', 'Just okay', 'Cold, dismissive'],
};

const BUTTON_LABELS = ['Get Started', 'Continue', 'Start Texting'];

// Three steps: 0 = welcome, 1 = age and language, 2 = optional emoji check.
export default function Onboarding({ initial, onDone }) {
  const [step, setStep] = useState(initial ? 1 : 0);
  const [age, setAge] = useState(initial?.age ?? null);
  const [language, setLanguage] = useState(initial?.language ?? null);
  const [meanings, setMeanings] = useState(initial?.meanings ?? {});

  const finish = () => onDone({ age, language, meanings });
  const next = () => (step < 2 ? setStep(step + 1) : finish());

  return (
    <div className="onboarding">
      <div className="ob-top">
        {step > 0 ? <button className="link" onClick={() => setStep(step - 1)}>‹ Back</button> : <span />}
        <div className="dots">
          {[0, 1, 2].map((i) => <i key={i} className={i === step ? 'on' : ''} />)}
        </div>
        {step === 2 ? <button className="link" onClick={finish}>Skip</button> : <span />}
      </div>

      <div className="ob-body">
        {step === 0 && (
          <>
            <div className="demo">
              <div className="bubble me">cant make it tonight</div>
              <div className="demo-emoji">😭😭 ↓</div>
              <div className="bubble me">omg im SO sorry, i really cant make it tonight 😭</div>
            </div>
            <h1>Say it with emoji</h1>
            <p>Change how your message sounds by picking emoji. More emoji, stronger tone. Mix them to blend.</p>
            <ol className="how">
              <li><b>1</b>Select the words you want to change</li>
              <li><b>2</b>Tap emoji in the ✨ row, or + for all emoji</li>
              <li><b>3</b>Check the preview, then tap ✓</li>
            </ol>
          </>
        )}

        {step === 1 && (
          <>
            <h1>About you</h1>
            <p>Emoji mean different things to different people. This helps us read yours the way you mean them.</p>
            <h3>Age</h3>
            <Choices options={AGES} value={age} onChange={setAge} />
            <h3>Language</h3>
            <Choices options={LANGUAGES} value={language} onChange={setLanguage} />
          </>
        )}

        {step === 2 && (
          <>
            <h1>Your emoji</h1>
            <p>Optional. When you send these, what do you usually mean?</p>
            {Object.entries(EMOJI_CHECK).map(([emoji, options]) => (
              <div className="check" key={emoji}>
                <span>{emoji}</span>
                <Choices
                  options={options}
                  value={meanings[emoji]}
                  onChange={(meaning) => setMeanings({ ...meanings, [emoji]: meaning })}
                />
              </div>
            ))}
          </>
        )}
      </div>

      <button className="primary" disabled={step === 1 && (!age || !language)} onClick={next}>
        {BUTTON_LABELS[step]}
      </button>
    </div>
  );
}

function Choices({ options, value, onChange }) {
  return (
    <div className="choices">
      {options.map((option) => (
        <button key={option} className={option === value ? 'on' : ''} onClick={() => onChange(option)}>
          {option}
        </button>
      ))}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { SCENARIOS } from './scenarios';

const METHODS = ['emoji', 'list', 'typed'];
// Which method comes first is set by the link, e.g. /study/?first=list. The other two follow
// in the same rotation (emoji → list → typed → emoji), so three people with the three links
// cover every order once (a Latin square).
const FIRST = METHODS.find((m) => m === new URLSearchParams(window.location.search).get('first')) ?? 'emoji';

const NAMES = { emoji: 'Emoji', list: 'Tone list', typed: 'Typed description' };
const HOW = {
  emoji: 'Select the words to change (or nothing, for the whole message), then tap emoji in the ✨ row, or tap + at the end of the row to see all emoji and search them. Tap an emoji again for a stronger tone, or tap different emoji to mix tones.',
  list: 'Select the words to change (or nothing, for the whole message), then tap a tone in the ✨ row.',
  typed: 'Select the words to change (or nothing, for the whole message), then tap the box in the ✨ row, describe how it should sound, and tap Go.',
};

// UMUX-Lite (Lewis, Utesch & Maher, CHI 2013): a two-question usability scale,
// answered from 1 (strongly disagree) to 7 (strongly agree). "System" is replaced by "method".
const UMUX_LITE = ["This method's capabilities meet my requirements.", 'This method is easy to use.'];

// Everything a participant does, in order. One block per method: practice, an easy task,
// a hard task, then UMUX-Lite. The scenarios keep their place while the methods rotate,
// so across the three orders each method meets each scenario once.
// Optional feedback comes last.
function plan(first) {
  const blocks = [0, 1, 2].flatMap((i) => {
    const method = METHODS[(METHODS.indexOf(first) + i) % 3];
    return [
      { kind: 'practice', method, block: i + 1 },
      { kind: 'task', method, number: 2 * i + 1, id: `easy-${i + 1}`, scenario: SCENARIOS.easy[i] },
      { kind: 'task', method, number: 2 * i + 2, id: `hard-${i + 1}`, scenario: SCENARIOS.hard[i] },
      { kind: 'usability', method },
    ];
  });
  return [...blocks, { kind: 'feedback' }];
}

// The app's address for a method, with the scenario's chat and the person's profile if given.
function appUrl(method, scenario, profile) {
  const params = new URLSearchParams({ method });
  scenario?.them.forEach((text) => params.append('them', text));
  if (scenario) params.set('draft', scenario.draft);
  if (profile) params.set('profile', JSON.stringify(profile));
  return `/?${params}`;
}

// Turns what the app reported during a task into its measures, in seconds.
// events: [{ type: 'style' | 'preview' | 'apply' | 'send', seconds since the chat appeared }]
//
// The task time runs from the chat appearing (they already read it on the task card) to their
// last ✓, the version they kept. So a slow tap on Send doesn't count. If they never applied
// a style, it ends at Send.
function measure(events) {
  const end =
    events.findLast((e) => e.type === 'apply')?.seconds ?? events.find((e) => e.type === 'send')?.seconds;
  const counted = events.filter((e) => e.seconds <= end);
  let waiting = 0;
  let lastChange = 0;
  for (const e of counted) {
    if (e.type === 'style') lastChange = e.seconds;
    if (e.type === 'preview') waiting += e.seconds - lastChange; // from a change until its preview showed
  }
  const round = (x) => Math.round(x * 10) / 10;
  return {
    seconds: round(end),
    waitingSeconds: round(waiting), // part of that spent waiting for previews
    previews: counted.filter((e) => e.type === 'preview').length, // how many versions they saw
    applied: events.filter((e) => e.type === 'apply').length,
  };
}

export default function Study() {
  const [participant, setParticipant] = useState(null);
  const [index, setIndex] = useState(0);
  // The emoji method asks for age and language once, during its practice. Its tasks reuse the answers.
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const onMessage = (e) => e.data?.type === 'profile' && setProfile(e.data.profile);
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  if (!participant) return <Setup onStart={setParticipant} />;
  const step = plan(FIRST)[index];
  if (!step) return <End />;

  // Saves a finished task or questionnaire to study/results.jsonl, then moves on.
  async function next(result) {
    if (result) {
      const record = { participant, method: step.method, ...result };
      await fetch('/api/results', { method: 'POST', body: JSON.stringify(record) });
    }
    setIndex(index + 1);
  }

  if (step.kind === 'practice') return <Practice key={index} step={step} profile={profile} onDone={next} />;
  if (step.kind === 'task') return <Task key={index} step={step} profile={profile} onDone={next} />;
  if (step.kind === 'usability') return <Usability key={index} step={step} onDone={next} />;
  return <Feedback onDone={next} />;
}

function Setup({ onStart }) {
  const [name, setName] = useState('');
  const [starting, setStarting] = useState(false);

  async function start() {
    setStarting(true); // so a double click doesn't start twice
    const res = await fetch('/api/start', { method: 'POST', body: JSON.stringify({ name: name.trim(), first: FIRST }) });
    onStart((await res.json()).participant);
  }

  return (
    <div className="study">
      <div className="panel">
        <h1>Emoji as Prompts</h1>
        <p>
          Thanks for helping! You will try three ways to change the tone of a text message. It takes about
          20 minutes. We are testing the tools, not you.
        </p>
        <p>Please use a laptop or desktop computer, not a phone.</p>
        <p className="note">Your name is only used to tell sessions apart. It will not appear in any report.</p>
        <label>
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button disabled={!name.trim() || starting} onClick={start}>Start</button>
      </div>
    </div>
  );
}

// Untimed: the person tries the method on the sample chat until they feel ready.
// For emoji, this is also where they answer the age and language questions, so that
// the timed emoji tasks can skip them.
function Practice({ step, profile, onDone }) {
  const needsProfile = step.method === 'emoji' && !profile;
  return (
    <div className="study">
      <div className="panel">
        <p className="note">Method {step.block} of 3</p>
        <h1>{NAMES[step.method]}</h1>
        <p>{HOW[step.method]} Then check the preview and tap ✓.</p>
        <p>Practice on any message for as long as you like. This part is not timed.</p>
        {needsProfile && <p className="note">First answer the questions in the app.</p>}
        <button disabled={needsProfile} onClick={() => onDone()}>I'm ready</button>
      </div>
      <iframe src={appUrl(step.method)} title="App" />
    </div>
  );
}

// card → doing (timed, until they tap Send) → rating
function Task({ step, profile, onDone }) {
  const { scenario } = step;
  const [phase, setPhase] = useState('card');
  const [src] = useState(() => appUrl(step.method, scenario, profile)); // fixed, so the chat never reloads
  const [sent, setSent] = useState('');
  const [rating, setRating] = useState(null);
  const frame = useRef(null);
  const loadedAt = useRef(null);
  const events = useRef([]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source !== frame.current?.contentWindow) return;
      events.current.push({ ...e.data, seconds: (performance.now() - loadedAt.current) / 1000 });
      if (e.data.type === 'send') {
        setSent(e.data.text);
        setPhase('rating');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  function finish() {
    const applies = events.current.filter((e) => e.type === 'apply');
    onDone({
      kind: 'task',
      scenario: step.id,
      target: scenario.target,
      ...measure(events.current),
      styles: applies.map((e) => e.style), // each style they applied: "💀×3 😭", "Friendly", or "“a bit annoyed”"
      appliedText: applies.at(-1)?.text, // the message right after their last ✓ (if it differs from text, they edited by hand)
      text: sent,
      rating,
    });
  }

  const header = <p className="note">Task {step.number} of 6 · {NAMES[step.method]}</p>;
  const target = (
    <>
      <p>Make your reply sound:</p>
      <p className="target">{scenario.target}</p>
    </>
  );

  if (phase === 'card') {
    return (
      <div className="study">
        <div className="panel">
          {header}
          <p>{scenario.situation}</p>
          <p className="note">Alex</p>
          {scenario.them.map((text) => (
            <p key={text} className="bubble them">{text}</p>
          ))}
          <p className="note">Your reply, already typed</p>
          <p className="bubble original">{scenario.draft}</p>
          {target}
          <p>Change it only with the ✨ tool, then tap Send. If you can't get it exactly, send the closest you can.</p>
          <p className="note">Read everything first. The clock starts when the chat appears.</p>
          <button onClick={() => setPhase('doing')}>Start</button>
        </div>
      </div>
    );
  }

  if (phase === 'doing') {
    return (
      <div className="study">
        <div className="panel">
          {header}
          {target}
          <p>Tap Send when it sounds right.</p>
        </div>
        <iframe ref={frame} src={src} title="App" onLoad={() => (loadedAt.current = performance.now())} />
      </div>
    );
  }

  return (
    <div className="study">
      <div className="panel">
        {header}
        <p>Original:</p>
        <p className="bubble original">{scenario.draft}</p>
        <p>You sent:</p>
        <p className="bubble sent">{sent}</p>
        <p>
          How close is what you sent to <b>{scenario.target.toLowerCase()}</b>?
        </p>
        <Scale points={7} value={rating} onPick={setRating} />
        <p className="ends"><span>Not at all</span><span>Exactly</span></p>
        <button disabled={!rating} onClick={finish}>Next</button>
      </div>
    </div>
  );
}

function Usability({ step, onDone }) {
  const [answers, setAnswers] = useState(UMUX_LITE.map(() => null));
  // UMUX-Lite score from 0 to 100.
  const score = Math.round(((answers[0] - 1 + answers[1] - 1) / 12) * 100);
  return (
    <div className="study">
      <div className="panel">
        <p className="note">About the method you just used</p>
        <h1>{NAMES[step.method]}</h1>
        <p>1 = strongly disagree, 7 = strongly agree</p>
        {UMUX_LITE.map((statement, i) => (
          <div className="question" key={statement}>
            <p>{statement}</p>
            <Scale points={7} value={answers[i]} onPick={(a) => setAnswers(answers.map((old, j) => (j === i ? a : old)))} />
          </div>
        ))}
        <button disabled={answers.includes(null)} onClick={() => onDone({ kind: 'usability', answers, score })}>
          Next
        </button>
      </div>
    </div>
  );
}

function Scale({ points, value, onPick }) {
  return (
    <div className="scale">
      {Array.from({ length: points }, (_, i) => i + 1).map((n) => (
        <button key={n} className={n === value ? 'on' : ''} onClick={() => onPick(n)}>{n}</button>
      ))}
    </div>
  );
}

// Optional, in their own words.
function Feedback({ onDone }) {
  const [prefer, setPrefer] = useState(null);
  const [why, setWhy] = useState('');
  const [confusing, setConfusing] = useState('');
  return (
    <div className="study">
      <div className="panel">
        <h1>Last step</h1>
        <p className="note">All optional. Skip anything you like.</p>
        <p>Which method would you actually use?</p>
        <div className="scale">
          {METHODS.map((m) => (
            <button key={m} className={m === prefer ? 'on' : ''} onClick={() => setPrefer(m)}>{NAMES[m]}</button>
          ))}
        </div>
        <p>Why?</p>
        <textarea value={why} onChange={(e) => setWhy(e.target.value)} />
        <p>Was anything confusing or annoying?</p>
        <textarea value={confusing} onChange={(e) => setConfusing(e.target.value)} />
        <button onClick={() => onDone({ kind: 'feedback', prefer, why, confusing })}>Finish</button>
      </div>
    </div>
  );
}

function End() {
  return (
    <div className="study">
      <div className="panel">
        <h1>Done. Thank you!</h1>
        <p>Your answers are saved. You can close this page.</p>
      </div>
    </div>
  );
}

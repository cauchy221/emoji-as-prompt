import { useEffect, useRef, useState } from 'react';
import { SCENARIOS } from './scenarios';

// Open /study/?debug to see the clocks while testing.
const DEBUG = new URLSearchParams(window.location.search).has('debug');

const METHODS = ['emoji', 'list', 'typed'];
const NAMES = { emoji: 'Emoji', list: 'Tone list', typed: 'Typed description' };
const HOW = {
  emoji: 'Select the words to change (or nothing, for the whole message), then tap emoji in the ✨ row. Tap an emoji again for a stronger tone, or tap different emoji to mix tones.',
  list: 'Select the words to change (or nothing, for the whole message), then tap a tone in the ✨ row.',
  typed: 'Select the words to change (or nothing, for the whole message), then tap the box in the ✨ row, describe how it should sound, and tap Go.',
};

// UMUX-Lite (Lewis, Utesch & Maher, CHI 2013): a two-question usability scale,
// answered from 1 (strongly disagree) to 7 (strongly agree). "System" is replaced by "method".
const UMUX_LITE = ["This method's capabilities meet my requirements.", 'This method is easy to use.'];

// Everything participant n does, in order. One block per method: practice, an easy task,
// a hard task, then UMUX-Lite. The method order shifts by one for each person (a Latin square),
// so across every three people each method goes first once and meets each scenario once.
function plan(n) {
  return [0, 1, 2].flatMap((i) => {
    const method = METHODS[(n - 1 + i) % 3];
    return [
      { kind: 'practice', method, block: i + 1 },
      { kind: 'task', method, number: 2 * i + 1, id: `easy-${i + 1}`, scenario: SCENARIOS.easy[i] },
      { kind: 'task', method, number: 2 * i + 2, id: `hard-${i + 1}`, scenario: SCENARIOS.hard[i] },
      { kind: 'usability', method },
    ];
  });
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
function measure(events, now) {
  const end =
    events.findLast((e) => e.type === 'apply')?.seconds ?? events.find((e) => e.type === 'send')?.seconds ?? now;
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
  const step = plan(participant)[index];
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
  return <Usability key={index} step={step} onDone={next} />;
}

function Setup({ onStart }) {
  const [n, setN] = useState('');
  const valid = Number(n) >= 1;
  return (
    <div className="study">
      <div className="panel">
        <h1>User study</h1>
        <label>
          Participant number
          <input type="number" min="1" value={n} onChange={(e) => setN(e.target.value)} />
        </label>
        {valid && (
          <p className="note">
            Method order: {plan(Number(n)).filter((s) => s.kind === 'practice').map((s) => NAMES[s.method]).join(' → ')}
          </p>
        )}
        <button disabled={!valid} onClick={() => onStart(Number(n))}>Start</button>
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
  const frame = useRef(null);
  const loadedAt = useRef(null);
  const events = useRef([]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.source !== frame.current?.contentWindow) return;
      events.current.push({ type: e.data.type, seconds: (performance.now() - loadedAt.current) / 1000 });
      if (e.data.type === 'send') {
        setSent(e.data.text);
        setPhase('rating');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const rate = (rating) =>
    onDone({ kind: 'task', scenario: step.id, target: scenario.target, ...measure(events.current), text: sent, rating });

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
          {DEBUG && <Clock loadedAt={loadedAt} events={events} />}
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
        <Scale points={7} onPick={rate} />
        <p className="ends"><span>Not at all</span><span>Exactly</span></p>
        {DEBUG && <pre className="debug">{JSON.stringify(measure(events.current), null, 1)}</pre>}
      </div>
    </div>
  );
}

// Debug only: live clocks and everything the app reported so far.
function Clock({ loadedAt, events }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => loadedAt.current && setNow((performance.now() - loadedAt.current) / 1000), 100);
    return () => clearInterval(timer);
  }, []);
  const m = measure(events.current, now);
  return (
    <div className="debug">
      <p>Clock: {now.toFixed(1)}s</p>
      <p>Task time (until last ✓): {m.seconds}s, waiting for previews: {m.waitingSeconds}s</p>
      {events.current.map((e, i) => (
        <p key={i}>{e.seconds.toFixed(1)}s {e.type}</p>
      ))}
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

function End() {
  return (
    <div className="study">
      <div className="panel">
        <h1>Done. Thank you!</h1>
        <p className="note">Saved in study/results.jsonl</p>
      </div>
    </div>
  );
}

// Optional settings in the page address, e.g. http://localhost:5173/?method=list&them=are you coming?&draft=yes
//
//   method   How the tone is given:
//              emoji  pick emoji (default, our design)
//              list   pick one tone from a fixed list, like today's phone keyboards
//              typed  describe the tone in your own words
//            list and typed exist to compare against emoji.
//   them     A message from the other person to start the chat with (repeat for more).
//            Without it, the chat starts with a sample conversation.
//   draft    Text already typed in the message box.
//   profile  Skip onboarding with this profile, as JSON: {"age":"18–24","language":"English"}
const params = new URLSearchParams(window.location.search);

export const METHOD = params.get('method') ?? 'emoji';
export const MESSAGES = params.has('them') ? params.getAll('them').map((text) => ({ from: 'them', text })) : null;
export const DRAFT = params.get('draft') ?? '';
export const PROFILE = params.has('profile') ? JSON.parse(params.get('profile')) : null;

// When the app runs inside another page (the study page in study/), this tells that page
// what the user did. On its own, nobody is listening.
export const report = (event) => window.parent.postMessage(event, window.location.origin);

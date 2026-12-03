// The six test scenarios. Each person does all six: one easy and one hard with each method.
//   easy: the target tone is one of the tone list's buttons, so the list needs just one tap.
//   hard: the target mixes tones or asks for a strength, which the list can't give.
// Each has the other person's message(s), the plain reply already typed, and the target tone.
// Alex is the other person in every chat, in a different role each time.
export const SCENARIOS = {
  easy: [
    {
      situation: 'Your teammate Alex asks about your group project.',
      them: ['did you finish your part of the slides?'],
      draft: 'yes i finished my part. it is in the shared folder.',
      target: 'Friendly',
    },
    {
      situation: 'Alex, your manager at your part-time job, asks you to cover a shift.',
      them: ['Hi, could you cover the Saturday morning shift this week?'],
      draft: 'i cant cover saturday, i already have plans that day.',
      target: 'Professional',
    },
    {
      situation: 'Your friend Alex just got good news.',
      them: ['I GOT THE INTERNSHIP!!!'],
      draft: 'congrats, that is great news.',
      target: 'Excited',
    },
  ],
  hard: [
    {
      situation: 'You are meeting your friend Alex for a movie, but you fell asleep on the train.',
      them: ['where are you? the movie starts in 10 min'],
      draft: 'i fell asleep on the train and missed my stop. i will be 30 min late.',
      target: 'Really sorry, but laughing at yourself',
    },
    {
      situation: 'Your roommate Alex forgot to do the dishes again.',
      them: ['sorry, i forgot the dishes again'],
      draft: 'its okay. please do them tonight.',
      target: 'A little annoyed, but still kind',
    },
    {
      situation: 'Your friend Alex did not get a job they really wanted.',
      them: ["i didn't get the job 😞"],
      draft: 'sorry to hear that. their loss. lets get food this weekend.',
      target: 'Very supportive, with a bit of humor to cheer them up',
    },
  ],
};

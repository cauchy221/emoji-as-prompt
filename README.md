# MojiTone: Emoji as Prompts for Easy Style Control in AI-Assisted Messaging

![MojiTone](assets/teaser.png)

## File structure

```
server/
  restyle.js       calls Claude to rewrite the draft
  prompts/         one prompt per method: emoji.md, list.md, typed.md
src/               the MojiTone app
  Onboarding.jsx   age group, language and emoji meanings
  Chat.jsx         chat, preview, apply and undo
  Keyboard.jsx     keyboard with the ✨ row and all emojis
  settings.js      options in the page address
study/             the user study page
  Study.jsx        practice, tasks, ratings and final questions
  scenarios.js     the six tasks
  api.js           saves the results
assets/            the figure above
vite.config.js     dev server, with the API endpoints
```

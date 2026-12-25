/**
 * What people give an AI along with their PowerPoint. The app and the website
 * show the same text, and test/quizPrompt.test.js opens its example, so what it
 * promises has to work. src/utils/writtenQuiz.js reads the answer.
 */
import { effectWords } from '../utils/theme.js';
import { FONT_SETS } from './defaultTheme.js';

export const PROMPT_EXAMPLE = {
  quiz: {
    name: 'Office Quiz Night',
    description: 'Twenty minutes of space, films and food.',
    questions: [
      {
        type: 'info',
        text: 'Welcome to Office Quiz Night',
        body: 'Three rounds. The first buzz answers.',
      },
      { type: 'round-header', text: 'Space', body: 'Ten points each. Wrong answers cost five.' },
      {
        type: 'text',
        text: 'Which planet has the most moons?',
        answer: 'Saturn',
        timer: 30,
        pointsCorrect: 10,
        pointsWrong: -5,
        afterWrong: 'next',
      },
      {
        type: 'text',
        text: 'Which of these is a star?\nA. Venus\nB. Sirius\nC. Titan\nD. Ceres',
        answer: 'B. Sirius',
        answerBy: 'type',
        pointsWrong: 0,
      },
      {
        type: 'image',
        text: 'Name this space telescope',
        mediaFile: 'media/slide-05.jpg',
        answer: 'Hubble',
      },
      { type: 'round-header', text: 'Pounce', body: 'Sure of it? Type it first for double.' },
      {
        type: 'text',
        text: 'Who directed Jaws?',
        answer: 'Steven Spielberg',
        answerBy: 'pounce',
        pounceRight: 20,
        pounceWrong: -10,
      },
      {
        game: 'connect',
        text: 'What connects these?',
        answer: 'Types of pasta',
        pointsCorrect: 40,
        data: { clues: ['Little worms', 'Butterflies', 'Little tongues', 'Quills'], drop: 10 },
      },
      { type: 'round-header', text: 'Rapid fire', body: 'Sixty seconds for each team.' },
      {
        game: 'rapid',
        text: 'Rapid fire 1',
        timer: 60,
        data: {
          items: [
            { q: 'Capital of Japan?', a: 'Tokyo' },
            { q: '7 times 8?', a: '56' },
          ],
        },
      },
      {
        type: 'text',
        text: 'How tall is the Eiffel Tower, in metres? The closest answer wins',
        answer: '330 metres',
        tiebreaker: true,
      },
    ],
  },
  theme: {
    name: 'Deep Space',
    colors: {
      bgVoid: '#0B1026',
      bgPanel: '#141B3D',
      bgRaised: '#202A5C',
      border: '#36428A',
      textPrimary: '#F4F6FF',
      textMuted: '#AAB4E6',
      accentPrimary: '#FFC845',
      accentSecondary: '#FF5470',
      accentWarn: '#FF9F45',
      accentSuccess: '#3DDC97',
    },
    font: 'Showtime',
    radius: '18px',
    effects: {
      background: 'stars',
      floor: 'grid',
      lights: 'theme',
      frame: 'neon',
      paper: 'theme',
      surface: 'glass',
      entrance: 'flip',
      buzzer: 'dome',
      motion: 'full',
      sounds: 'full',
      glow: 60,
    },
  },
};

export const QUIZ_PROMPT = `I have attached a PowerPoint of a quiz. Turn all of it into a quiz file for QNAHUT, a quiz night app with a big screen, phone buzzers and a host's desk. Read this whole message before you start.

# 1. Read the slides

- Go through every slide in order, including its speaker notes, tables, text inside pictures, and hidden slides. Do not skip, shorten or merge questions.
- Work out what each slide is: a title, the rules, a round title, a question, an answer, or decoration.
- The answer is often somewhere else: on the next slide, in the notes, in an animation, in bold or another colour, or in a list at the end. Match every answer to its question. Never leave an answer as a slide of its own, and never put it in the question's text.
- Keep the wording and the language of the slides. Fix only clear typing mistakes.
- Keep the points, negative marks, timers and rules the slides give. Where they say nothing, use the usual values below.
- Leave out decoration, "Any questions?" slides, and slides that only repeat something.
- If an answer is missing, work it out. If you are not certain, write your best answer and add it to the list at the end (part 9). Do not invent questions.

# 2. Shape of the file

It is one JSON object: { "quiz": { "name", "description", "questions": [] }, "theme": {} }

"questions" is the running order: slides and questions together, exactly as they should be played. Do not add ids, question numbers, team names, passwords or fields that are not listed here.

# 3. Slides without points

- { "type": "info", "text": "title", "body": "a few lines" } for a welcome, rules or a message
- { "type": "round-header", "text": "round name", "body": "what is special about it" } before the first question of every round. If the slides have no rounds, group the questions into rounds of 5 to 10 by topic.
- { "type": "image-slide", "mediaFile": "media/slide-03.jpg" } for a picture that fills the screen

Keep "body" under 40 words. Use \\n for a new line.

# 4. Questions

"type" is one of:
- "text": words only
- "image" or "video": words beside a picture or video
- "image-only" or "video-only": just the picture or video. Still write "text", because the host sees it.

Every question has "text" and "answer". Add any of these when it differs from the usual value:
- "timer": seconds, usually 30
- "pointsCorrect": usually 10
- "pointsWrong": usually -5. Use 0 for no negative marks.
- "allowPartial": true or false, usually true. "pointsPartial": usually 5
- "answerBy": how teams answer
  - "buzz": the first team to buzz answers. This is the usual way.
  - "type": every team types an answer on its phone. Good for written rounds and multiple choice.
  - "talk": no buzzers, the host asks the teams in turn
  - "pounce": teams that are sure type a secret answer first for more points, then the question goes round the others. Use it where the slides say pounce, or bounce and pounce. Set "pounceRight" and "pounceWrong" to its points.
- "afterWrong": "next" passes a wrong answer to the next team (also called pass, bounce or infinite bounce), "open" lets the other teams buzz. Leave it out if the question simply ends. "passPoints": what it is worth then, if that is different.
- "showAnswer": "after-scoring" (usual), "on-timer-end" or "manual"
- "hideAfterTimer": true hides the question when the time is up
- "tiebreaker": true for a tiebreaker

For multiple choice, use the game "choice" (part 5). If the choices must stay in their own order, use a "text" question: put each choice on its own line in "text", as A. B. C. D., and write the letter and the words in "answer".

# 5. Ready-made games

Use one when a slide clearly fits it, instead of "type". Clues go from hardest to easiest. "drop" is how many points each extra clue costs, and "pointsCorrect" is what the first clue is worth. The points must still be above 0 at the last clue.

- "game": "connect": what links these? "data": { "clues": ["", "", "", ""], "drop": 10 }. 2 to 10 clues. A picture clue is { "text": "", "image": "media/slide-07-1.jpg" }
- "game": "whoami": clues about one person, place or thing. "data": { "clues": ["", "", ""], "drop": 10 }. 2 to 8 clues
- "game": "blur": a picture that gets clearer. "data": { "image": "media/slide-09.jpg", "drop": 10 }
- "game": "sound": guess the sound. "data": { "audio": "media/slide-10.mp3", "drop": 10 }
- "game": "order": put in order. "data": { "items": ["first", "second", "third"] } in the RIGHT order, 3 to 8 items. The app mixes them and works out the answer.
- "game": "rapid": quick questions for one team. "data": { "items": [{ "q": "", "a": "" }] }, up to 40, "timer": 60. Make one for each team if the slides have a set for each.
- "game": "grid": a Jeopardy-style board. "data": { "columns": [{ "name": "topic", "cells": [{ "q": "", "a": "" }] }] }. 2 or more topics, easiest question first. "pointsCorrect" is what the first row is worth.

- "game": "choice": multiple choice. "data": { "items": ["the right one", "", "", ""] } with the RIGHT one first, 2 to 6 choices. The app mixes them.
- "game": "crossword": "data": { "words": [{ "q": "clue", "a": "WORD" }] }, 2 to 12 words. The app lays it out, so every word must share a letter with another word. "pointsCorrect" is for each word.
- "game": "scramble": mixed-up letters. "data": { "word": "Nairobi", "drop": 10 }. Three letters or more. Every extra letter costs "drop".
- "game": "match": which goes with which? "data": { "items": [{ "q": "left side", "a": "right side that belongs to it" }] }, 2 to 6 pairs. The app mixes them.
- "game": "zoom": a picture seen from far too close, in 5 steps. "data": { "image": "media/slide-11.jpg", "spot": { "x": 50, "y": 50 }, "drop": 10 }. "spot" is where it starts, in percent from the left and the top.
- "game": "tiles": a picture behind 12 tiles that go one by one. "data": { "image": "media/slide-12.jpg", "drop": 5 }. "pointsCorrect" is usually 60.
- "game": "shadow": guess it from its shape. "data": { "emoji": "🦘" }, or { "image": "media/slide-13.png" } with a see-through background
- "game": "memory": look at things, then they are gone. "data": { "items": ["🔑", "🍋", "📷"] }, 3 to 15 words, emoji or pictures. "text" is the question about them.
- "game": "film": a video that stops just in time. "data": { "film": "media/slide-14.mp4", "stopAt": 5 }, in seconds. "text" is what you ask then.
- "game": "top": the most popular answers. "data": { "items": [{ "q": "answer", "a": "40" }] }, best first, "a" is its points. 2 to 8 answers
- "game": "closest": every team types a number and the nearest wins. "data": { "number": 330, "unit": "metres" }
- "game": "wheel": a wheel of fortune. "data": { "items": ["Sing it", "Mime it"] }, or no items for the names of the teams. If a topic on it should bring up a question, write it as { "text": "Space", "questions": [{ "q": "", "a": "" }] }.
- "game": "boxes": pick a box. "data": { "items": ["10", "-10", "Sing!"] }, 2 to 12. Points or words.

For a map or anything else that fits none of these, use an "image" question with a picture of the slide.

# 6. Pictures, sound and video

- Take the real files out of the PowerPoint. Name them after the slide, such as media/slide-05.jpg, and write that name in "mediaFile" (or in "data" for a game). Use jpg, png, gif, webp, mp4, webm, mp3, wav or ogg. Make pictures at most 1600 pixels wide.
- The picture must not show the answer. Crop it out if it does.
- If a slide links to a YouTube or Vimeo video, write that link in "mediaFile" of a "video" question.
- Never invent a file, a web address or a picture. If you cannot take the file out, keep the question, leave "mediaFile" out, and list the slide at the end (part 9). The host will add the picture.

# 7. Theme

Make a theme that matches the slides: their colours if they have clear ones, otherwise colours that suit the topic.
- Every colour is #RRGGBB. "bgVoid" is a dark background. "bgPanel", "bgRaised" and "border" are lighter steps of it, in that order.
- "textPrimary" must be very easy to read on "bgRaised", and "textMuted" on "bgPanel".
- "accentPrimary" is one strong main colour, bright against the background. "accentSecondary" is the buzzer and must look different from it. "accentWarn" is a warning, "accentSuccess" means right.
- "font" is one of: ${FONT_SETS.map(({ label }) => label).join(', ')}
- "effects" is the stage and how things move. Choose what suits the topic, but leave "motion" and "sounds" at full. ${effectWords()} "glow" is 0 to 100.

# 8. A short example of the whole file

${JSON.stringify(PROMPT_EXAMPLE, null, 2)}

# 9. Check, then hand it over

Check before you answer: every question on the slides is there and in the right order; every one has an answer; no question gives its own answer away; every game has enough clues or items; every file you name exists; and the JSON is valid, with double quotes, no comments and no comma after the last item.

Then:
- If you can make files: make a normal zip with "quiz.json" at the top and the pictures in a "media" folder. Name it after the quiz with the ending .qnahutpkg.zip, such as Office-Quiz-Night.qnahutpkg.zip, and give me that file to download.
- If you cannot make files: answer with the complete JSON in one code block. Never shorten it with "..." or "and so on".

After it, tell me in a few lines how many questions and rounds you made, which answers you were not certain of, and which slides still need a picture, sound or video.`;

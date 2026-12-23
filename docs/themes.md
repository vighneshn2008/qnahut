# Make your own theme

A theme changes the whole show at once: the big screen, every phone and your desk.
Open your quiz and choose **Theme**. Everything you change is shown at once, and
**Undo changes** takes you back.

- [Start from a look](#start-from-a-look)
- [Colours](#colours)
- [Letters](#letters)
- [Shape and movement](#shape-and-movement)
- [Picture and sound](#picture-and-sound)
- [Save it and share it](#save-it-and-share-it)
- [Let an AI make one](#let-an-ai-make-one)
- [The theme file](#the-theme-file)

## Start from a look

Pick the ready-made look that is closest to what you want: Midnight, Cyber Arena, Neon
Noir, Ocean, Molten, Emerald, Royal Gold, Mono or Out of Galaxy. Then change it.
**Surprise me** makes up new colours that go together.

## Colours

Four colours do most of the work:

| Colour        | Where you see it                                  |
| ------------- | ------------------------------------------------- |
| Background    | Behind everything. Panels and lines follow it.    |
| Main colour   | The big screen's frame, main buttons, highlights. |
| Second colour | The buzzer.                                       |
| Text          | Everything people read.                           |

If something becomes hard to read, QNAHUT says so and **Fix it** repairs it. The other
six are under **All colours**.

For a school or a company, use its strongest colour as the main colour and a very dark
version of the same colour as the background. Dark backgrounds look best on a projector.

## Letters

There are nine pairs of fonts: Showtime, Arena, Tech, Clean, Poster, Modern, Retro,
Comic and Luxury. The first font is for headings and the second for reading. Retro and
Luxury suit short questions. For long ones, Clean and Modern are easier to read from
the back of the room.

## Shape and movement

- **Corners** go from square to very round.
- **Background behind the pages** is a studio curtain, soft colours or plain.
- **How questions appear**: rise, 3D flip, zoom or slide.
- **Buzzer on the phones**: a dome, an arcade key or a light ring.
- **Movement**: choose Calm on a slow computer, or if movement bothers someone.

## Picture and sound

Add a **background picture** and your own **buzzer sound**. Choose files rather than web
links if the room has no internet. A dark picture without small details works best, and
a buzzer sound should be about a second long.

## Save it and share it

The theme is saved inside your quiz. To use it in another quiz, open **Save, open, or
make one with AI**, give it a name and choose **Save as a file**. In the other quiz,
choose **Open a file**.

## Let an AI make one

In the same place, **Copy a request for AI** copies a ready-written request. Paste it
into any AI chat, write your topic in it, and paste the answer back into QNAHUT. Then
choose **Use it**.

## The theme file

It is a plain JSON file, so you can also write one by hand. Leave out what you don't
want to change, and Midnight fills the gaps.

```json
{
  "name": "School colours",
  "colors": {
    "bgVoid": "#0B2A1C",
    "bgPanel": "#123A28",
    "bgRaised": "#1B4D37",
    "border": "#2F6B50",
    "textPrimary": "#F7FFF9",
    "textMuted": "#A9CDB9",
    "accentPrimary": "#FFC93C",
    "accentSecondary": "#FF5A4F",
    "accentWarn": "#FFA24D",
    "accentSuccess": "#5BE39B"
  },
  "fonts": {
    "display": "'Poppins', system-ui, sans-serif",
    "body": "'Source Sans 3', system-ui, sans-serif",
    "mono": "'IBM Plex Mono', monospace"
  },
  "radius": "12px",
  "backgroundImage": "",
  "buzzerSoundDataUrl": "",
  "effects": {
    "background": "curtain",
    "entrance": "rise",
    "buzzer": "arcade",
    "motion": "full",
    "glow": 60
  }
}
```

| Field                | What it takes                                                          |
| -------------------- | ---------------------------------------------------------------------- |
| `colors`             | `#RRGGBB` only. Anything else is ignored.                              |
| `fonts`              | One of the nine pairs, or any font installed on the computers you use. |
| `radius`             | How round corners are, from `0px` to `28px`.                           |
| `backgroundImage`    | A web link or a `data:` link.                                          |
| `buzzerSoundDataUrl` | The same, for a sound.                                                 |
| `effects.background` | `curtain`, `aurora` or `none`                                          |
| `effects.entrance`   | `rise`, `flip`, `zoom` or `slide`                                      |
| `effects.buzzer`     | `dome`, `arcade` or `ring`                                             |
| `effects.motion`     | `full` or `calm`                                                       |
| `effects.glow`       | How strongly things glow, from 0 to 100.                               |

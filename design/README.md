# Margin design comparison

Three alternatives for the same sample study session. Choose A, B or C at any time, including while answering a question. The prototype uses two cards per selected topic, all drawn from the existing sample packs. No results persist across refreshes. The player graphic in B tracks study steps and has no audio.

Run from the repository root.

```sh
npm ci --prefix design --ignore-scripts
node design/preview.mjs --serve
```

Open [the local comparison](http://127.0.0.1:3173/). Omit the server option to generate a standalone offline copy in `.tmp/compare.html`. The app and its database are independent of this preview.

All three font families are packaged with their SIL Open Font Licenses in the standalone file.

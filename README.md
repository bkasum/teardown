# Teardown

Take any page apart. Give it a URL and get its type, color, motion and buttons as tokens, on a design system page you can click through.

**See it live: [teardown-skill.vercel.app](https://teardown-skill.vercel.app)**

![The Teardown page, showing a design system pulled from a website](docs/preview.png)

```sh
npx github:bkasum/teardown jig-design-system.vercel.app
```

It takes about 20 seconds and needs Node 20 or later, plus Google Chrome or Microsoft Edge.

## What you get

| File | What it is |
| --- | --- |
| `index.html` | The design system page: type styles, colors, motion, buttons, shape. One file, works offline. |
| `tokens.css` | Variables, text styles, buttons with every state, and keyframes. |
| `figma.json` | Variables you can drag into Figma. |
| `figma.md` | A prompt that builds variables, text styles and a button component through the Figma MCP server. |
| `teardown.json` | Everything it measured. |

## Use it with your agent

Paste this into Claude Code, Cursor or any coding agent:

```
Read skills/teardown/SKILL.md in https://github.com/bkasum/teardown and follow it. Take apart this page: <url>
```

The skill runs the command, renames tokens by what they do, checks the result against the real page, and tells you what is worth learning from it. To keep it, copy `skills/teardown` into your agent's skills folder.

## Options

```
--out <folder>   where to write (default: teardown-<site>)
--dark           measure the site's dark mode
--width <px>     measure another screen size (default: 1440)
```

## How it works

1. Opens the page in your own Chrome and scrolls it once.
2. Reads computed styles from what's visible, and marks anything it only found in the CSS.
3. Asks Chrome to show each button hovered, pressed and focused. Nothing is clicked.
4. Merges near matches and names what's left. If the site has names for its durations and curves, it uses those.

## Limits

- One page at a time, at one width.
- Motion run by a library bundled into the site's code, such as GSAP, can't be seen from outside.
- Menus and dialogs that need a click don't show up.
- Names are guesses. Rename them by meaning.
- Figma has no variable type for curves, so they import as text.

## Be fair

Use it to learn how good pages work, or to document your own. Colors, fonts, names and logos belong to their owners.

MIT. Made by [Ben Kasum](https://benkasum.info). The type on the pages is [Inter](https://rsms.me/inter/), under its own [license](site/fonts/LICENSE).

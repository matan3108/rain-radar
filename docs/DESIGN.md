# Design principles

- **Phone first**, 390 px wide, right to left. The same page must also hold at the program's 380-1000 px. Nothing scrolls sideways.
- **Four screens, one tab bar:** עכשיו, מכ״ם, שבוע, מילון. A new feature goes into one of them, not into a fifth tab.
- **Colors only from the variables in `:root`**, and each has a dark value. Blue = rain, orange = sun and focus,
  purple = forecast, red = problem. Never color alone: words or an icon say the same thing.
- **Fonts:** Secular One for titles, Rubik for text, each with a system fallback.
- **Big, simple and touchable:** short sentences, large icons, comfortable finger targets, a visible focus ring.
- **Motion is optional:** the radar film does not start by itself under `prefers-reduced-motion`.
- **Layers:** the top bar and the tab bar are above everything, including the map's buttons.
- **No framework, no build step.** Plain HTML, CSS and JavaScript in one file.

# Blue explanatory pages

| Capability | Status | Finding |
|---|---|---|
| Guided pages, six chapters, audio, transition | VERIFIED | Order, playback and entry to the simulation all confirmed. |
| Kimi design and content preserved | VERIFIED | Data identical. Six untouched tabs identical in text, plus the One ground page. Changes are additive. |

## Tested

- The page opens on Guided orders. "Start with God" opens chapter 1.
- The order is God, Reality + Witness, The Human, Human Agent, Trinity Timeline, Held + Open. One chapter shows at a time.
- All six recordings played without error, 11 to 14 seconds each. They stop on leaving. The voice is synthetic.
- Chapter 6 leads to the simulation, and the browser Back button returns.
- All 12 tabs open at 1360 and 390 pixels with no sideways page overflow and no script errors.

## Compared with Kimi's original

- Embedded data is identical. Overview, General, Moral, Decision map, Classifications and Vocabulary have identical text. One ground is byte-identical.
- Fonts, sizes and colors match on every element sampled, including the serif chapter headings.
- Added: the blue and red backgrounds, a sixth card, audio bars, and Previous and Next buttons.
- Changed: the original showed all chapters on one scrolling page. Now one shows at a time, so printing or searching the page finds only that chapter.

## Weak spots

- **B21 (low)** The "offline" page contacts Google Fonts. `apps/guided/build.py:7`
- **B22 (low)** The navigation bar is cut off on common laptop widths. `apps/guided/build.py:16`
- **B26 (low)** Chapter links open the wrong page. `apps/guided/source.html:913`
- The browser's grey audio player is the one element that looks foreign to the design.
- dual_review uses a green serif theme unlike the rest of ORBITS.

See `screenshots/kimi_original_*` beside `screenshots/current_*`.

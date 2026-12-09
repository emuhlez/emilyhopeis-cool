---
name: portfolio-media
description: >-
  Ship portfolio videos, posters, and screenshots at product craft quality.
  Use when editing images/work media, Planning Mode / Skills / BUILD / Desktop
  clips, light-dark theme variants, cursor overlays, Studio recolors, mockups,
  encode fidelity, or anything under tools/media/.
---

# Portfolio media craft

Treat every clip like a shipped product surface. Verify frame by frame, not at thumbnail size. Apply this to **every** new or revised clip and still — not only Planning Mode.

## Default workflow

1. **Dark master first.** Capture or edit in dark Studio (or the app’s native dark chrome). Keep `*-dark` as the source of truth.
2. **Clean the story.** Crop to the subject; remove stray chrome (History, Queued chips, headers). Rebuild clipped menus instead of cutting them off.
3. **Motion.** Stable states, subpixel shifts, bouncy ease that lands exactly on target. UI→UI is a container morph, never an empty box.
4. **Light variant.** Recolor chrome with real app tokens via `tools/media/` — never invert by eye.
5. **Wire both themes** in `viewer.js` / card `data-*` attrs. Regenerate posters from the final clip.
6. **Verify** (checklist below) before reporting done.

## Encode fidelity (non-negotiable)

UI text dies under soft encodes. Defaults for all pipeline outputs:

| Setting | Value |
|---------|--------|
| Codec | `libx264` |
| Pixel format | `yuv420p` (web) |
| Preset | `veryslow` |
| CRF | **14** |
| Extra | `-x264-params aq-mode=3:aq-strength=1.0` |
| Scale | `flags=lanczos` when resizing |

- Prefer **one** decode→process→encode pass. Do not stack CRF 20+ re-encodes.
- Before shipping, check bitrate: a 1600×900 UI clip under ~350 kbps is usually too soft — rebuild from the best master.
- If the only master is already crushed, say so; ask for a higher-quality capture rather than pretending CRF can invent detail.
- Back up replaced files before overwrite (`/tmp/oldlight/` or similar).

## Motion

- Segment into stable states; hold through brief flickers.
- Moves: subpixel blend of two rolls — never integer snaps or exponential follow.
- Transitions: easeOutBack or damped spring (~0.6–0.8s). **Force spring convergence** to the exact target at the end.
- Container morph (composer↔card): one rounded rect, content rides anchored edges, overlapping crossfade, outline at full alpha, never an empty mid-frame.
- Numeric seam check: mean frame-to-frame difference must taper into/out of every transition with no spike at handoff to real footage.

## Framing

- Crop to what tells the story; scale ~1.25× so it reads on the card.
- Widen crop or rebuild edges for menus/popovers.
- Demo cursor: sync to `video.currentTime`, keyframes in % of frame, visible press on click (`CURSOR_TRACKS` in `viewer.js`). After remaking a clip, **re-check morph/click times** — regenerating can shift them.

## Light and dark

- Ship both themes: `src`/`dark`, `poster`/`posterDark`; cards use `data-video`/`data-video-dark`.
- Light = real app colors. Roblox Studio Foundation tokens live in:
  `/Applications/RobloxStudio.app/Contents/Resources/ExtraContent/LuaPackages/Packages/_Index/RbxDesignFoundations-*/RbxDesignFoundations/Default/Light.lua`
  - Panel `#F7F7F8`, card `#FFFFFF`, text `#202227` / `#494D5A` / `#6A6F81`
  - Navy-tinted strokes; ActionEmphasis `#335FFF` unchanged in both themes
- Recolor **chrome only**. Keep 3D viewports, colored icons, brand colors.
- Site chrome (page bg, accent) is separate from in-clip Studio chrome — don’t conflate them.

## Tooling (`tools/media/`)

| Script | Use |
|--------|-----|
| `lighten_studio.py` | Dark→light Studio recolor (surfaces via opening, text via coverage, viewport keep-rect) |
| `mockup_light.py` | Laptop mockups: light bezel + Studio light screen + untouched viewport |
| `remove_history.py` | Erase stacked History box from full-Studio 1920×1080 dark recordings |
| `planning_composer_clip.py` | Composer-only Planning Mode card clip (morphs, crop, zoom) |
| `requirements.txt` | `numpy`, `scipy` |

Venv: prefer a project or durable path; `/tmp/venv` gets wiped. Recreate with `python3 -m venv … && pip install -r tools/media/requirements.txt` when missing.

`PLANNING_FLOW_SRC` overrides the flow master for the composer clip. Use a dark master that matches the cursor timeline.

Details: [reference.md](reference.md)

## Verification checklist

Copy and tick before reporting:

```
- [ ] Contact sheet of the full clip
- [ ] Full-res crops: borders, buttons, small links, corners, morphs
- [ ] Frame count matches intended source / cursor track
- [ ] Bitrate / CRF meets encode bar (CRF 14)
- [ ] Posters regenerated from final light + dark
- [ ] Browser check light + dark themes
- [ ] Cursor clicks still land (if overlay present)
- [ ] Dark `*-dark` kept; backups of replaced files
```

## Scaling to a new project clip

1. Record or pull the highest-bitrate dark master available.
2. Decide crop story (full Studio vs subject-only).
3. Clean chrome → motion → encode dark at CRF 14.
4. Lighten with Studio tokens (or mockup compositor).
5. Wire viewer + card; add cursor track if the story needs clicks.
6. Run the verification checklist.

Do not lower the craft bar to ship faster. Cut scope (fewer shots) before cutting fidelity.

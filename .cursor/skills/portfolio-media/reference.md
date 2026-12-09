# Portfolio media — reference

## Encode command template

```bash
ffmpeg -y -f rawvideo -pix_fmt rgb24 -s ${W}x${H} -r 30 -i - \
  -vf "format=yuv420p" \
  -an -c:v libx264 -preset veryslow -crf 14 \
  -x264-params "aq-mode=3:aq-strength=1.0" \
  -movflags +faststart OUT.mp4
```

When scaling: `scale=W:H:flags=lanczos`.

## `lighten_studio.py`

```bash
# UI-only clip (no 3D viewport)
python tools/media/lighten_studio.py SRC-dark.mp4 OUT.mp4

# Full Studio with viewport keep-rect x0,y0,x1,y1
GENERIC=1 python tools/media/lighten_studio.py SRC-dark.mp4 OUT.mp4 420,255,1440,1024

# Stills
python tools/media/lighten_studio.py SRC-dark.jpg OUT.jpg [KEEP_RECT]

# Chunk a long video
START=0 COUNT=360 GENERIC=1 python tools/media/lighten_studio.py ...
```

Env: `START`, `COUNT`, `GENERIC` (colored-icon path for stills/full frames).

## `mockup_light.py`

```bash
python tools/media/mockup_light.py LIGHT_REF DARK OUT
python tools/media/mockup_light.py light-card.mp4 dark-card.mp4 out.mp4 [start count]
```

Keeps the light laptop chrome from `LIGHT_REF`, recolors the screen from `DARK` with Studio tokens, preserves the detected 3D viewport.

## `remove_history.py`

```bash
python tools/media/remove_history.py DARK_1920x1080.mp4 OUT-dark.mp4
```

Needs `history_label.npy` beside the script. Dark Surface_100 fill `#191A1F`.

## `planning_composer_clip.py`

```bash
PLANNING_FLOW_SRC=path/to/dark-flow.mp4 python tools/media/planning_composer_clip.py
```

Writes `images/work/planning-mode-chat-dark.mp4`. Then lighten for the light card. After rebuild, verify morph times vs `CHAT_CURSOR` in `viewer.js`.

## Studio Foundation (light)

From `RbxDesignFoundations/Default/Light.lua`:

| Role | RGB |
|------|-----|
| Surface_0 / cards | 255,255,255 |
| Surface_100 / panel | 247,247,248 |
| Content Emphasis | 32,34,39 |
| Content Default | 73,77,90 |
| Content Muted | 106,111,129 |
| Stroke | 27,37,75 @ high transparency |
| ActionEmphasis | 51,95,255 |

## Site vs clip color

- **Site light theme** (`styles.css` `:root`): cool paper `#f5f4f1`, ink `#11130f`, solar accent `#e4f222` (Ramp-inspired, cooled).
- **In-clip Studio light**: Foundation tokens above via `lighten_studio.py`.
- Never recolor the page to Studio panel gray or Studio clips to site paper cream.

## Viewer wiring

```js
{ type: 'video',
  src: 'images/work/foo.mp4',
  dark: 'images/work/foo-dark.mp4',
  poster: 'images/work/foo.jpg',
  posterDark: 'images/work/foo-dark.jpg' }
```

Cards:

```html
data-video="images/work/foo.mp4" data-video-dark="images/work/foo-dark.mp4"
data-poster="images/work/foo.jpg" data-poster-dark="images/work/foo-dark.jpg"
```

## Quality triage

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Soft/blocky text | CRF too high / re-encode stack | CRF 14, single pass from best master |
| Soft after “upgrade” | Master was already ~200–300 kbps | New capture at higher bitrate |
| Morph seam flash | Spring not converging / empty mid-frame | Force end state; anchored crossfade |
| Cursor misses | Clip remade, times shifted | Re-measure `CURSOR_TRACKS` |
| Light looks yellow/inverted | Guessed remap | Foundation tokens + lighten_studio |
| Viewport inverted | Keep-rect missing | Pass KEEP_RECT / use mockup_light |

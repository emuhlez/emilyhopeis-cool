"""Clean up the slash-command menu above the Planning Mode composer.
usage: CLIP OUT light|dark

Light: the menu surface comes out of the recolor as gray ~238; Studio's light popover is
white like the composer, so remap the surface to white and keep text contrast.
Rebuild: the outline is redrawn as one rounded rect over the first frame after the menu
closes (same composer position), with the original menu content pasted inside.
  chat clip (1600x900): the right side was rebuilt from a clipped overhang.
  flow clip (1920x1080, light only): the overhang over the 3D viewport kept dark-theme colors,
  so the highlight is extended from the panel side and its rounded end mirrored.
Chat clip, every frame: the leftover panel background around the composer is flattened to the page."""
import subprocess, sys
import numpy as np
from scipy import ndimage as ndi

CLIP, OUT, THEME = sys.argv[1], sys.argv[2], sys.argv[3]
probe = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                 '-show_entries', 'stream=width,height', '-of', 'csv=p=0', CLIP])
W, H = (int(v) for v in probe.decode().strip().split(','))
ROW = np.array([217, 217, 217]) if THEME == 'light' else np.array([52, 55, 66])
INK = 32.0
RAD = 7.0
INSET = 5
if W == 1600:
    X0, Y1, VALID, ROW_STOP = 580, 480, None, None
else:
    X0, Y1, VALID, ROW_STOP = 31, 936, 418, 445   # panel ends at 420; highlight ends at 445

def row_box(f):
    m = np.abs(f.astype(np.int16) - ROW).max(axis=2) <= 4
    lab, n = ndi.label(m)
    if not n:
        return None
    sizes = ndi.sum(m, lab, range(1, n + 1))
    k = int(np.argmax(sizes)) + 1
    if sizes[k - 1] < 8000:
        return None
    sl = ndi.find_objects(lab == k)[0]
    if sl[1].start > X0 + 20:
        return None
    return sl[1].start, sl[0].start, ROW_STOP or sl[1].stop, sl[0].stop

def menu_rect(f, rb):
    rx0, ry0, rx1, _ = rb
    cx = (rx0 + min(rx1, VALID or rx1)) // 2
    ys = np.arange(max(0, ry0 - 16), ry0)
    col = f[ys, cx].astype(np.float32).mean(axis=1)
    surf = f[ry0 - 4, cx].astype(np.float32).mean()
    y0 = int(ys[np.argmax(np.abs(col - surf))])
    return X0, y0, rx1 + (rx0 - X0), Y1

XS = np.arange(W, dtype=np.float32)[None, :]
YS = np.arange(H, dtype=np.float32)[:, None]

def sdf(x0, y0, x1, y1, rad):
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    qx = np.abs(XS - cx) - ((x1 - x0) / 2 - rad)
    qy = np.abs(YS - cy) - ((y1 - y0) / 2 - rad)
    return np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - rad

NEAR = 10

def flatten_page(f, page):
    """The cropped Assistant panel leaves a ring of its own background around the composer,
    with hard rectangular edges. Anything near the page color that connects to the frame edge
    (so outside every outline) becomes exactly the page color."""
    near = np.abs(f.astype(np.int16) - page).max(axis=2) <= NEAR
    lab, _ = ndi.label(near)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    outside = np.isin(lab, edge[edge > 0])
    out = f.copy()
    out[outside] = page
    return out

def fix(f, behind):
    rb = row_box(f)
    if rb is None:
        return f, None
    x0, y0, x1, y1 = menu_rect(f, rb)
    src = f.astype(np.float32)
    ym = (y0 + y1) // 2
    border = src[ym, x0 - 2:x0 + 3][np.argmax(np.abs(src[ym, x0 - 2:x0 + 3] - src[ym, x0 + 6]).sum(axis=1))].copy()
    lead = rb[0] - (x0 + INSET)
    ix0, iy0, ix1, iy1 = x0 + INSET, y0 + INSET, rb[2] + lead, y1 - INSET + 1
    content = src[iy0:iy1, ix0:ix1].copy()
    if VALID:
        # extend the panel side across the overhang
        v = VALID - 4 - ix0
        content[:, v:] = content[:, v - 1:v]
    # the original right end isn't trustworthy in either clip: mirror the rounded start onto it
    k = lead + 8
    content[:, -k:] = content[:, :k][:, ::-1]
    if THEME == 'light':
        hl = ndi.binary_dilation(np.abs(content - ROW).max(axis=2) <= 6, iterations=1)
        s = float(np.median(content[content.mean(axis=2) > 230].mean(axis=1)))
        k = (255.0 - INK) / (s - INK)
        mapped = np.clip(255.0 - (s - content) * k, 0, 255)
        content = np.where(hl[:, :, None], content, mapped)
        surf = np.array([255.0, 255.0, 255.0])
    else:
        surf = np.median(src[iy0:iy1, ix0:ix0 + 3].reshape(-1, 3), axis=0)
    d = sdf(x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5, RAD)[:, :, None]
    fill = np.clip(0.5 - d, 0, 1)
    line = np.clip(1.0 - np.abs(d + 0.5) / 0.9, 0, 1)
    out = src.copy()
    # covers the old menu's drop shadow too
    out[y0 - 8:y1 + 8, x0 - 3:x1 + 16] = behind[y0 - 8:y1 + 8, x0 - 3:x1 + 16]
    if VALID:
        # the dark menu's drop shadow spreads further over the (static) viewport
        out[y0 - 16:y1 + 70, VALID + 2:x1 + 50] = behind[y0 - 16:y1 + 70, VALID + 2:x1 + 50]
    out = out + (surf - out) * fill
    out[iy0:iy1, ix0:ix1] = content
    out = out + (border - out) * line
    return (out + 0.5).astype(np.uint8), (x0, y0, x1, y1, tuple(int(v) for v in surf), tuple(int(v) for v in border))

dec = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', CLIP,
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
frames = []
while True:
    buf = dec.stdout.read(W * H * 3)
    if len(buf) < W * H * 3:
        break
    frames.append(np.frombuffer(buf, np.uint8).reshape(H, W, 3))
menu = [i for i in range(min(90, len(frames))) if row_box(frames[i]) is not None]
behind = frames[menu[-1] + 1]
print('menu frames', menu, file=sys.stderr)

enc = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                        '-vf', 'format=yuv420p', '-an', '-c:v', 'libx264', '-preset', 'veryslow',
                        '-crf', '14', '-x264-params', 'aq-mode=3:aq-strength=1.0',
                        '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
page = np.median(np.stack([frames[0][4, 4], frames[0][4, -5], frames[0][-5, 4], frames[0][-5, -5]]), axis=0).astype(np.uint8)
for i, f in enumerate(frames):
    if i in menu:
        f, info = fix(f, behind)
        print(i, info, file=sys.stderr)
    if W == 1600:
        f = flatten_page(f, page)
    enc.stdin.write(f.tobytes())
enc.stdin.close()
print('frames', len(frames), 'exit', enc.wait(), file=sys.stderr)

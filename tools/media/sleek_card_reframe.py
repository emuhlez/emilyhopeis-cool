"""Rebuild a calm laptop card cut from the panel master.
usage: SRC OUT

The panel already has a Ken Burns path baked in. We do not add a second
camera. Instead we:
  - slow the opening zoom with ease time remapping
  - replace the harsh mid/end jumps with short eased morphs
  - hold the settled framing (no extra crop — panel is already framed)
  - encode 1536x1024 CRF-14
"""
import subprocess, sys
import numpy as np
import cv2

SRC, OUT = sys.argv[1], sys.argv[2]
probe = subprocess.check_output([
    'ffprobe', '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,r_frame_rate',
    '-of', 'csv=p=0', SRC
]).decode().strip().split(',')
SW, SH = int(probe[0]), int(probe[1])
num, den = probe[2].split('/')
FPS = float(num) / float(den)
OW, OH = 1536, 1024

def ease_out_back(t):
    t = max(0.0, min(1.0, t))
    c1 = 1.70158
    c3 = c1 + 1
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2

def ease_in_out(t):
    t = max(0.0, min(1.0, t))
    return 3 * t * t - 2 * t * t * t

# Soften opening + replace jump segments. Also bridge the hard cut near 31s.
SEGS = [
    ('slow',  2.80, 0.00, 1.55),
    ('play',  22.50, 1.55, 24.35),
    ('morph', 1.10, 24.35, 27.30),
    ('play',  4.20, 27.30, 31.85),
    ('morph', 1.00, 31.85, 32.20),   # Δ71 hard cut
    ('play',  0.55, 32.20, 32.95),
    ('morph', 0.95, 32.95, 33.35),   # Δ39 cut
    ('play',  0.90, 33.35, 34.55),
    ('morph', 0.80, 34.55, 34.95),   # Δ20 cut
    ('play',  6.90, 34.95, 42.30),
    ('morph', 1.10, 42.30, 44.55),
    ('hold',  1.70, 44.55),
]

def build_schedule(segs, fps):
    frames = []
    for seg in segs:
        kind, dur = seg[0], seg[1]
        n = max(1, int(round(dur * fps)))
        if kind == 'play':
            a, b = seg[2], seg[3]
            for i in range(n):
                u = i / max(n - 1, 1)
                frames.append(('src', a + (b - a) * u))
        elif kind == 'slow':
            a, b = seg[2], seg[3]
            for i in range(n):
                u = ease_in_out(i / max(n - 1, 1))
                frames.append(('src', a + (b - a) * u))
        elif kind == 'morph':
            a, b = seg[2], seg[3]
            for i in range(n):
                # ease-in-out so Δ tapers at both handoffs (easeOutBack slams)
                p = ease_in_out(i / max(n - 1, 1))
                frames.append(('morph', a, b, p))
        elif kind == 'hold':
            t = seg[2]
            for _ in range(n):
                frames.append(('src', t))
    return frames

def resample(img):
    """Full-frame scale to card size (panel is already subject-framed)."""
    return cv2.resize(img, (OW, OH), interpolation=cv2.INTER_AREA)

def morph_frames(a, b, p):
    if p >= 0.999:
        return b
    if p <= 0.001:
        return a
    # Downscale for ECC stability/speed, apply warp at full res via scaled matrix
    scale = 0.25
    ag = cv2.cvtColor(cv2.resize(a, None, fx=scale, fy=scale), cv2.COLOR_RGB2GRAY)
    bg = cv2.cvtColor(cv2.resize(b, None, fx=scale, fy=scale), cv2.COLOR_RGB2GRAY)
    warp = np.eye(2, 3, dtype=np.float32)
    try:
        cv2.findTransformECC(
            ag, bg, warp, cv2.MOTION_AFFINE,
            (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 1e-3),
            None, 1
        )
    except cv2.error:
        return cv2.addWeighted(a, 1.0 - p, b, p, 0)
    # warp is dst→src on the downscaled pair (OpenCV ECC). Scale translation.
    warp[0, 2] /= scale
    warp[1, 2] /= scale
    # OpenCV 5 warpAffine expects src→dst unless WARP_INVERSE_MAP is set.
    W_inv = np.eye(2, 3, dtype=np.float32) * (1.0 - p) + warp * p
    aw = cv2.warpAffine(
        a, W_inv, (a.shape[1], a.shape[0]),
        flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP,
        borderMode=cv2.BORDER_REPLICATE
    )
    try:
        Winv = cv2.invertAffineTransform(warp)
        Wb = np.eye(2, 3, dtype=np.float32) * p + Winv * (1.0 - p)
        bw = cv2.warpAffine(
            b, Wb, (b.shape[1], b.shape[0]),
            flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP,
            borderMode=cv2.BORDER_REPLICATE
        )
    except cv2.error:
        bw = b
    out = cv2.addWeighted(aw, 1.0 - p, bw, p, 0)
    if p > 0.92:
        # force converge onto the target
        out = cv2.addWeighted(out, 1.0 - (p - 0.92) / 0.08, b, (p - 0.92) / 0.08, 0)
    return out

class FrameSource:
    def __init__(self, path):
        self.path = path
        self.cap = cv2.VideoCapture(path)
        self.idx = -1
        self.cache = {}
        self.pinned = set()

    def get(self, t):
        i = int(round(t * FPS))
        i = max(0, i)
        if i in self.cache:
            return self.cache[i]
        if i <= self.idx:
            self.cap.set(cv2.CAP_PROP_POS_FRAMES, i)
            ok, fr = self.cap.read()
            if not ok:
                raise RuntimeError(f'seek miss {i}')
            self.idx = i
            rgb = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)
        else:
            while self.idx < i:
                ok, fr = self.cap.read()
                if not ok:
                    raise RuntimeError(f'EOF at {self.idx + 1}')
                self.idx += 1
            rgb = cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)
        self.cache[i] = rgb
        if len(self.cache) > 12:
            for k in list(self.cache.keys()):
                if k in self.pinned or k == i or k == i - 1:
                    continue
                del self.cache[k]
                if len(self.cache) <= 8:
                    break
        return rgb

    def pin(self, t):
        i = int(round(t * FPS))
        self.pinned.add(i)
        return self.get(t)

    def close(self):
        self.cap.release()

schedule = build_schedule(SEGS, FPS)
src = FrameSource(SRC)
for seg in SEGS:
    if seg[0] == 'morph':
        src.pin(seg[2])
        src.pin(seg[3])
        print(f'pinned morph {seg[2]} → {seg[3]}', file=sys.stderr)
src.cap.release()
src.cap = cv2.VideoCapture(SRC)
src.idx = -1

enc = subprocess.Popen(
    ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
     '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-',
     '-vf', 'format=yuv420p', '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '14',
     '-x264-params', 'aq-mode=3:aq-strength=1.0',
     '-movflags', '+faststart', OUT],
    stdin=subprocess.PIPE)

for i, step in enumerate(schedule):
    if step[0] == 'src':
        img = src.get(step[1])
    else:
        img = morph_frames(src.get(step[1]), src.get(step[2]), step[3])
    enc.stdin.write(resample(img).tobytes())
    if (i + 1) % 100 == 0:
        print(f'frame {i + 1}/{len(schedule)}', file=sys.stderr)

enc.stdin.close()
src.close()
code = enc.wait()
print('frames', len(schedule), 'exit', code, '->', OUT, file=sys.stderr)
raise SystemExit(code)

# make.js가 뽑은 그림을 게임용 webp로 묶고, 나무·아스팔트·종이 바탕을 만든다.  python3 pack.py <png 폴더> <img/puzzle 폴더>
import sys, os
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); C = 144
im = lambda n: Image.open(f'{src}/{n}.png').convert('RGBA')
def small(i, w, h): # 반투명 가장자리가 검어지지 않게 색에 투명도를 곱해서 줄인다
    a = np.asarray(i, float); a[..., :3] *= a[..., 3:] / 255; ch = [np.asarray(Image.fromarray(a[..., k].astype('float32')).resize((w, h), Image.LANCZOS)) for k in range(4)]
    b = np.stack(ch, -1); al = np.clip(b[..., 3:], 0, 255); b[..., :3] = np.where(al > 1, b[..., :3] * 255 / np.maximum(al, 1), 0); b[..., 3:] = al; return Image.fromarray(np.clip(b, 0, 255).astype('uint8'), 'RGBA')
def atlas(name, items, cols, w, h, q=84):
    W = Image.new('RGBA', (cols * w, -(-len(items) // cols) * h))
    for k, n in enumerate(items):
        i = im(n); s = small(i, round(i.width * C / 288), round(i.height * C / 288)); W.paste(s, (k % cols * w + (w - s.width) // 2, k // cols * h + (h - s.height) // 2))
    W.save(f'{out}/{name}.webp', quality=q, method=6)
F = C * 3 // 2
atlas('cube', ['cube-' + k for k in 'o1 i2 i3 v3 i4 o4 t4 l4 s4 p5 v5 u5'.split()], 4, F, F)
atlas('road', [f'road-{m}-{d}' for d in (0, 1) for m in (5, 10, 3, 6, 12, 9)], 6, F, F)
atlas('thing', 'stone stone2 stone3 cat mouse dog rabbit house tree pine burrow flag ball turf'.split(), 4, F, F)
for k, n in (('car', 2), ('truck', 3)):
    L = C * n + C // 2
    atlas(k + 'h', [f'{k}-{i}-h' for i in range(8)], 2, L, F); atlas(k + 'v', [f'{k}-{i}-v' for i in range(8)], 8, F, L)
atlas('amb', ['amb-h'], 1, C * 5 // 2, F, 88); atlas('brickh', ['brickh'], 1, F, C); atlas('brickv', ['brickv'], 1, C, F)
for n in 'cell-dark cell-light moss moss2 lawn lawn2'.split(): im(n).convert('RGB').resize((C, C), Image.LANCZOS).save(f'{out}/{n}.webp', quality=80, method=6)
# ---------- 이어 붙여도 표가 안 나는 바탕 ----------
R = np.random.default_rng(5)
def fog(w, h, sx, sy): # 가로 sx, 세로 sy만큼 번진 잡음
    f = np.fft.fft2(R.standard_normal((h, w))); fy, fx = np.fft.fftfreq(h)[:, None], np.fft.fftfreq(w)[None]; n = np.fft.ifft2(f * np.exp(-2 * np.pi**2 * ((fx * sx)**2 + (fy * sy)**2))).real; return n / n.std()
def save(n, a, q=80): Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(f'{out}/{n}.webp', quality=q, method=6)
def plank(c, amp): g = fog(512, 512, 70, 2.2) * .5 + fog(512, 512, 40, .9) * .35 + fog(512, 512, 90, 14) * .6; return np.array(c, float) * (1 + amp * g[..., None])
save('wood', plank((232, 205, 163), .045)); save('oak', plank((122, 78, 46), .12))
save('asphalt', np.array([66, 68, 74.]) * (1 + .13 * fog(256, 256, .7, .7) + .05 * fog(256, 256, 20, 20))[..., None]); save('felt', np.array([236, 230, 217.]) * (1 + .022 * fog(256, 256, .8, .8) + .012 * fog(256, 256, 14, 14))[..., None])
yy, xx = np.mgrid[0:360, 0:360] / 360.; s = np.zeros((360, 360)); e = np.zeros((360, 360)) # 구겼다 편 종이: 접힌 줄마다 양쪽 밝기가 다르다
for _ in range(26):
    t = R.uniform(0, np.pi); x, y = R.uniform(0, 1, 2); d = (xx - x) * np.cos(t) + (yy - y) * np.sin(t); along = -(xx - x) * np.sin(t) + (yy - y) * np.cos(t); fade = np.exp(-(along / R.uniform(.15, .5))**2); a = R.uniform(.3, 1) * R.choice([-1, 1]); s += a * np.tanh(d / .006) * np.exp(-np.abs(d) / .16) * fade; e += np.exp(-(d / .004)**2) * fade * R.uniform(.2, .8)
v = np.clip(.93 + .028 * s + .035 * e + .008 * fog(360, 360, 1, 1), .72, 1); save('paper', np.repeat((v * 255)[..., None], 3, -1), 78)

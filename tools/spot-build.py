#!/usr/bin/env python3
"""틀린그림찾기 그림 만들기.  python3 tools/spot-build.py 그림폴더 [번호 ...]
tools/spot-src.json 을 읽어 img/spot/번호.webp(바탕), 번호-p.webp(바뀐 조각 모음), 번호-t.webp(작은 그림)와 spot-pics.js 를 만든다.
 a    그림 파일. dy 가 있으면 한 장에 위아래로 짝지은 그림이고, 없으면 b(고친 그림 목록)와 짝을 이룬다.
 s    아래 좌표의 배율(좌표 / s = 그림의 픽셀)   box [x0,y0,x1,y1] 쓸 곳
 bake 늘 바탕에 붙여 둘 조각   wipe 상표나 글자를 지울 곳 [x,y,w,h] (단색 바탕 위의 그림만 지워진다. 끝에 1 을 더하면 칸을 통째로 메운다)
       d 틀린 곳 목록: n 이름, r [x,y,w,h] (여러 칸이면 rs [[..],[..]]), l 어려움 1~3, b 몇 번째 고친 그림(0),
      h [색상 처음,끝,새 색상] 이면 고친 그림 없이 그 색만 바꾼다(OpenCV 색상 0~179, sat 최소 채도, ds 채도 더하기, dv 밝기 더하기)
 w    먼저 이 너비로 맞춘 뒤 잰 좌표일 때 그 너비(짝 그림만)
 f 1  좌우로 뒤집어도 되는 그림(글자가 없는 그림)
필요한 것: pip install opencv-python-headless numpy"""
import json, os, sys
import cv2, numpy as np
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(ROOT, 'img', 'spot'); W = 1440

def align(A, B):  # B 를 A 위에 꼭 맞게 옮긴다
    g = [cv2.cvtColor(q, cv2.COLOR_BGR2GRAY) for q in (A, B)]; w = np.float32([[1, 0, 0], [0, 1, 0]])
    m = np.full(g[0].shape, 255, np.uint8); m[:150] = 0; m[-60:] = 0
    try: _, w = cv2.findTransformECC(g[0], g[1], w, cv2.MOTION_AFFINE, (3, 150, 1e-6), m, 7)
    except cv2.error: print('  맞추기 실패, 그대로 씀')
    return cv2.warpAffine(B, w, (A.shape[1], A.shape[0]), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)

def patch(A, Bs, d, box, s):  # 조각 하나: 자리와 색, 투명도
    rs = [[round(v / s) for v in r] for r in d.get('rs', [d.get('r')])]; X0, Y0, X1, Y1 = box
    x, y = min(r[0] for r in rs), min(r[1] for r in rs); w, h = max(r[0] + r[2] for r in rs) - x, max(r[1] + r[3] for r in rs) - y
    x0, y0, x1, y1 = max(x, X0), max(y, Y0), min(x + w, X1), min(y + h, Y1); a = A[y0:y1, x0:x1]
    if 'h' in d:
        lo, hi, to = d['h']; H = cv2.cvtColor(a, cv2.COLOR_BGR2HSV).astype(int); t = H[..., 0]
        m = ((t >= lo) & (t <= hi) if lo <= hi else (t >= lo) | (t <= hi)) & (H[..., 1] >= d.get('sat', 70)) & (H[..., 2] >= d.get('val', 40))
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
        n, l, st, _ = cv2.connectedComponentsWithStats(m)  # 작은 얼룩은 버린다
        m = np.isin(l, [q for q in range(1, n) if st[q][4] >= d.get('min', 60)]).astype(np.float32)
        H[..., 0] = to; H[..., 1] = np.clip(H[..., 1] + d.get('ds', 0), 0, 255); H[..., 2] = np.clip(H[..., 2] + d.get('dv', 0), 0, 255)
        c = cv2.cvtColor(H.astype(np.uint8), cv2.COLOR_HSV2BGR); al = cv2.GaussianBlur(m, (0, 0), 1.2)
        ys, xs = np.where(m > 0); q = 6
        if not len(ys): raise SystemExit(f'색을 못 찾음: {d}')
        u0, v0, u1, v1 = max(0, xs.min() - q), max(0, ys.min() - q), min(a.shape[1], xs.max() + q), min(a.shape[0], ys.max() + q)
        return (x0 + u0, y0 + v0, u1 - u0, v1 - v0), c[v0:v1, u0:u1], al[v0:v1, u0:u1]
    b = Bs[d.get('b', 0)][y0:y1, x0:x1].astype(np.float32); H, W_ = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W_].astype(np.float32); big = 1e4  # 그림 가장자리에 닿은 쪽은 흐리지 않는다
    edge = lambda r: np.minimum.reduce([xx + x0 - r[0] + (big if r[0] <= X0 else 0), yy + y0 - r[1] + (big if r[1] <= Y0 else 0), r[0] + r[2] - 1 - xx - x0 + (big if r[0] + r[2] >= X1 else 0), r[1] + r[3] - 1 - yy - y0 + (big if r[1] + r[3] >= Y1 else 0)])
    e = np.maximum.reduce([edge(r) for r in rs]); ring = (e >= 0) & (e < 8); b += np.median(a[ring].astype(np.float32) - b[ring], axis=0)  # 둘레 색에 맞춘다
    al = np.clip(e / 14, 0, 1); al = al * al * (3 - 2 * al)
    return (x0, y0, W_, H), np.clip(b, 0, 255).astype(np.uint8), al.astype(np.float32)

def wipe(im, r, s):  # 단색 간판 위의 글자를 지운다
    x, y, w, h = [round(v / s) for v in r[:4]]; q = im[y:y + h, x:x + w]; far = np.abs(q.astype(int) - np.median(q.reshape(-1, 3), axis=0)).max(2) > 16
    m = np.pad(np.ones((h - 2, w - 2), np.uint8), 1) if len(r) > 4 else cv2.dilate(far.astype(np.uint8), np.ones((7, 7))); q[:] = cv2.inpaint(q, m, 5, cv2.INPAINT_TELEA)

def fit(A, p): return cv2.resize(A, (p['w'], round(A.shape[0] * p['w'] / A.shape[1])), interpolation=cv2.INTER_AREA) if 'w' in p else A

def build(p, src):
    A = cv2.imread(os.path.join(src, p['a'])); s = p.get('s', 1)
    if 'dy' in p: y0 = p.get('y0', 0); Bs = [A[y0 + p['dy']:]]; A = A[y0:A.shape[0] - p['dy']]
    else: A = fit(A, p); Bs = [cv2.imread(os.path.join(src, f)) for f in p['b']]; Bs = [cv2.resize(b, (A.shape[1], A.shape[0]), interpolation=cv2.INTER_AREA) if b.shape != A.shape else b for b in Bs]
    Bs = [align(A, b) for b in Bs]; box = [round(v / s) for v in p['box']] if 'box' in p else [0, 0, A.shape[1], A.shape[0]]; A = A.copy()
    for r in p.get('wipe', []):
        for im in [A, *Bs]: wipe(im, r, s)
    for r in p.get('bake', []):
        (x, y, w, h), c, al = patch(A, Bs, {'r': r}, box, s); q = A[y:y + h, x:x + w]; q[:] = (q * (1 - al[..., None]) + c * al[..., None]).astype(np.uint8)
    k = W / (box[2] - box[0]); H = round((box[3] - box[1]) * k); size = lambda im: cv2.resize(im, (max(1, round(im.shape[1] * k)), max(1, round(im.shape[0] * k))), interpolation=cv2.INTER_AREA)
    base = cv2.resize(A[box[1]:box[3], box[0]:box[2]], (W, H), interpolation=cv2.INTER_AREA); cv2.imwrite(f"{OUT}/{p['id']}.webp", base, [cv2.IMWRITE_WEBP_QUALITY, 82])
    cv2.imwrite(f"{OUT}/{p['id']}-t.webp", cv2.resize(base, (260, round(H * 260 / W)), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
    ps = []
    for d in p['d']:
        (x, y, w, h), c, al = patch(A, Bs, d, box, s); rgba = size(np.dstack([c, np.round(al * 255).astype(np.uint8)])); ps.append([d, round((x - box[0]) * k), round((y - box[1]) * k), rgba])
    X = Y = row = 0; at = []  # 조각을 한 장에 모은다
    for q in ps:
        h, w = q[3].shape[:2]
        if X + w > W: X = 0; Y += row + 2; row = 0
        at.append((X, Y)); X += w + 2; row = max(row, h)
    sheet = np.zeros((Y + row, W, 4), np.uint8)
    for q, (x, y) in zip(ps, at): h, w = q[3].shape[:2]; sheet[y:y + h, x:x + w] = q[3]
    cv2.imwrite(f"{OUT}/{p['id']}-p.webp", sheet, [cv2.IMWRITE_WEBP_QUALITY, 86])
    return {'id': p['id'], 'n': p['n'], 'w': W, 'h': H, 'f': p.get('f', 0), 'd': [[q[0]['n'], q[1], q[2], q[3].shape[1], q[3].shape[0], *xy, q[0].get('l', 1)] for q, xy in zip(ps, at)]}

if __name__ == '__main__':
    src, only = sys.argv[1], sys.argv[2:]; spec = json.load(open(os.path.join(HERE, 'spot-src.json'), encoding='utf-8')); js = os.path.join(ROOT, 'spot-pics.js'); old = {}
    os.makedirs(OUT, exist_ok=True)
    if only and os.path.exists(js): old = {q['id']: q for q in json.loads(open(js, encoding='utf-8').read().split('window.SPOT_PICS = ', 1)[1].rstrip().rstrip(';'))}
    todo = [p for p in spec if not only or p['id'] in only]
    with Pool() as pool: new = dict(zip([p['id'] for p in todo], pool.starmap(build, [(p, src) for p in todo])))
    res = [new.get(p['id']) or old[p['id']] for p in spec]; print(f'{len(new)}장 만듦, 모두 {len(res)}장')
    with open(js, 'w', encoding='utf-8') as f:
        f.write('// 틀린그림찾기 그림 목록. tools/spot-build.py 가 만든다 (직접 고치지 않는다).\n// d: [틀린 곳 이름, x, y, w, h, 조각 x, 조각 y, 어려움 1~3]\nwindow.SPOT_PICS = [\n' + ',\n'.join('  ' + json.dumps(q, ensure_ascii=False, separators=(',', ':')) for q in res) + '\n];\n')

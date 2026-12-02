# Copies the picked bingo pictures from a candidates folder into
# public/bingo/<word>.jpg: stray specks outside the subject (sparkles the
# model adds) are whitened, the subject is cropped square with a small margin,
# and the picture is saved at 480 px, enough for a 1.5" square at 300 dpi.
# Usage: python3 scripts/bingo-pick.py <candidates dir> word=try … (e.g. cat=3)
#        a value with a slash is a file path instead (cat=/path/cat.jpg)
import sys, os
from collections import deque
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "bingo")
SIZE, SMALL = 480, 256

def ink(px):
    return min(px) < 232

def pick(src, dst):
    im = Image.open(src).convert("RGB")
    W, H = im.size
    sm = im.resize((SMALL, SMALL))
    p = sm.load()
    seen = [[False] * SMALL for _ in range(SMALL)]
    comps = []
    for y in range(SMALL):
        for x in range(SMALL):
            if seen[y][x] or not ink(p[x, y]):
                continue
            q = deque([(x, y)]); seen[y][x] = True
            n, x0, y0, x1, y1 = 0, x, y, x, y
            while q:
                cx, cy = q.popleft(); n += 1
                x0, y0, x1, y1 = min(x0, cx), min(y0, cy), max(x1, cx), max(y1, cy)
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < SMALL and 0 <= ny < SMALL and not seen[ny][nx] and ink(p[nx, ny]):
                            seen[ny][nx] = True; q.append((nx, ny))
            comps.append((n, x0, y0, x1, y1))
    big = max(c[0] for c in comps)
    main = [c for c in comps if c[0] >= big * 0.04]
    bx0, by0 = min(c[1] for c in main), min(c[2] for c in main)
    bx1, by1 = max(c[3] for c in main), max(c[4] for c in main)
    # Specks wholly outside the subject's box are whitened; anything inside
    # it (eyes, buttons) stays.
    s = W / SMALL
    px = im.load()
    for n, x0, y0, x1, y1 in comps:
        if n >= big * 0.04 or (x0 >= bx0 and x1 <= bx1 and y0 >= by0 and y1 <= by1):
            continue
        for yy in range(int(y0 * s) - 2, int((y1 + 1) * s) + 2):
            for xx in range(int(x0 * s) - 2, int((x1 + 1) * s) + 2):
                if 0 <= xx < W and 0 <= yy < H:
                    px[xx, yy] = (255, 255, 255)
    # Paper white: JPEG haze near white becomes white.
    im = im.point(lambda v: 255 if v > 244 else v)
    side = max(bx1 - bx0, by1 - by0) * s * 1.08
    cx, cy = (bx0 + bx1 + 1) / 2 * s, (by0 + by1 + 1) / 2 * s
    box = tuple(int(round(v)) for v in (cx - side / 2, cy - side / 2, cx + side / 2, cy + side / 2))
    canvas = Image.new("RGB", (box[2] - box[0], box[3] - box[1]), "white")
    canvas.paste(im.crop((max(0, box[0]), max(0, box[1]), min(W, box[2]), min(H, box[3]))), (max(0, -box[0]), max(0, -box[1])))
    canvas.resize((SIZE, SIZE), Image.LANCZOS).save(dst, quality=88)

if __name__ == "__main__":
    cand, picks = sys.argv[1], sys.argv[2:]
    os.makedirs(OUT, exist_ok=True)
    for arg in picks:
        word, t = arg.split("=")
        src = t if "/" in t else os.path.join(cand, f"{word}-{t}.jpg")
        pick(src, os.path.join(OUT, f"{word}.jpg"))
        print(word, "<-", os.path.basename(src))

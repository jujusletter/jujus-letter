# 주주스 레터 편지 장식 만들기 (12/26). 사용: python3 scripts/letter_lines.py → art/st/ 에 저장
# 전부 여기서 계산해서 그리는 도형. 참고 이미지는 분위기만 보고, 잘라 쓰거나 따라 그리지 않는다.
# flap        : 화면 맨 위 봉투 덮개 (가로로 늘려 쓴다)
# vine        : 덮개 아래 양옆에 걸리는 가는 펜 덩굴 (왼쪽용, 오른쪽은 CSS로 뒤집는다)
# scroll_*    : 속이 빈 두 줄 소용돌이 모서리 (왼쪽 위)
# damask      : 분홍 면에 은은하게 깔리는 덩굴 무늬 타일
# dots_*      : 점 자수 장미. stitch.py의 장미·잎을 점으로 찍는다. card_dots = 공유 카드(1080x1920) 테두리
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stitch import G, rose, leaf, curve, flower5, frame_n

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'art/st')
INK = '#161616'; PINK = '#FFE1EB'

def swirl(x, y, deg, L, k0, k1, n=90):
    """(x,y)에서 deg 방향으로 L만큼. 굽은 정도가 k0에서 k1로 변해서 끝이 말린다."""
    a = math.radians(deg); ds = L / n; pts = [(x, y)]
    for i in range(n):
        t = (i + .5) / n; a += (k0 + (k1 - k0) * t * t) * ds
        x += math.cos(a) * ds; y += math.sin(a) * ds; pts.append((x, y))
    return pts
def line(pts): return 'M' + 'L'.join('%.1f %.1f' % p for p in pts)
def pen(pts, w0=.45, w1=1.5):
    """가운데가 도톰하고 끝이 가는 펜 선"""
    n = len(pts) - 1; A = []; B = []
    for i, (x, y) in enumerate(pts):
        p, q = pts[max(0, i - 1)], pts[min(n, i + 1)]; dx, dy = q[0] - p[0], q[1] - p[1]; d = math.hypot(dx, dy) or 1
        w = (w0 + (w1 - w0) * math.sin(math.pi * i / n) ** 1.5) / 2
        A.append((x - dy / d * w, y + dx / d * w)); B.append((x + dy / d * w, y - dx / d * w))
    return line(A + B[::-1]) + 'Z'
def petal(x, y, deg, L, W):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a)
    f = lambda u, v: '%.1f %.1f' % (x + u * c - v * s, y + u * s + v * c)
    return 'M%sC%s %s %sC%s %s %sZ' % (f(0, 0), f(L * .3, W), f(L * .75, W * .8), f(L, 0), f(L * .75, -W * .8), f(L * .3, -W), f(0, 0))
def star(x, y, r):
    f = lambda *v: tuple(round(q, 1) for q in v)
    return 'M%s %sQ%s %s %s %sQ%s %s %s %sQ%s %s %s %sQ%s %s %s %sZ' % f(x, y - r, x, y, x + r * .6, y, x, y, x, y + r, x, y, x - r * .6, y, x, y, x, y - r)
def svg(w, h, body, extra=''): return '<svg xmlns="http://www.w3.org/2000/svg" width="%g" height="%g" viewBox="0 0 %g %g"%s>%s</svg>' % (w, h, w, h, extra, body)
def save(k, s): open(os.path.join(OUT, k + '.svg'), 'w').write(s); print(k, len(s))

def flap():
    # 덮개 안쪽에 덮개 색, 아래 끝은 살짝 둥글게. 가로로 늘어나도 선 굵기는 그대로
    d = 'M-2 -2V46L188 147Q195 151 202 147L392 46V-2Z'
    save('flap', svg(390, 152, '<path d="%s" fill="%s" stroke="%s" stroke-width="1" vector-effect="non-scaling-stroke"/>' % (d, PINK, INK), ' preserveAspectRatio="none"'))

def at(pts, t):
    i = min(len(pts) - 2, int(t * (len(pts) - 1))); (x, y), (u, v) = pts[i], pts[i + 1]
    return x, y, math.degrees(math.atan2(v - y, u - x))
def off(parent, t, turn, L, k0, k1):
    """부모 줄기의 t 지점에서 turn도 꺾여 나오는 가지"""
    x, y, a = at(parent, t); return swirl(x, y, a + turn, L, k0, k1)

def vine():
    ink = []; thin = []; dots = []; st = []
    def leaves(parent, *spec):
        for t, turn, L in spec: x, y, a = at(parent, t); thin.append(petal(x, y, a + turn, L, L * .24))
    # 덮개 선을 따라 내려가는 큰 줄기 + 나란히 도는 가는 줄
    main = swirl(-3, 8, 52, 150, -.012, .105); ink.append(pen(main, .5, 1.7))
    thin.append(line(swirl(-3, 2, 50, 140, -.0125, .135)))
    # 아래로 떨어지는 줄기
    drop = off(main, .17, 38, 150, .012, -.075); ink.append(pen(drop, .5, 1.6)); thin.append(line(off(main, .12, 44, 128, .012, -.10)))
    # 되말리는 가지들
    a = off(main, .42, 34, 58, .012, .16); ink.append(pen(a, .4, 1.3))
    b = off(main, .60, -30, 36, .0, .30); ink.append(pen(b, .35, 1.1))
    c = off(drop, .30, -42, 50, .006, .21); ink.append(pen(c, .4, 1.3))
    d = off(drop, .55, 30, 34, .01, .28); ink.append(pen(d, .35, 1.1))
    leaves(main, (.26, -34, 11), (.33, 34, 11), (.52, -30, 11), (.70, 40, 9)); leaves(drop, (.40, 34, 11), (.48, -36, 11), (.66, -34, 10), (.76, 34, 9))
    # 두 가지 사이에 늘어진 진주 줄
    x0, y0, _ = at(main, .56); x1, y1, _ = at(drop, .62)
    for i in range(1, 14):
        t = i / 14; x = x0 + (x1 - x0) * t; y = y0 + (y1 - y0) * t + 20 * math.sin(math.pi * t) * (1 - .3 * t)
        dots.append('<circle cx="%.1f" cy="%.1f" r="%s"/>' % (x + 6 * math.sin(math.pi * t), y, 2 if i == 7 else 1.05))
        if i == 7: st.append((x + 6, y + 11, 8))
    x, y, _ = at(drop, 1); st += [(x + 13, y + 10, 5)]
    body = '<path fill="%s" d="%s"/><path fill="none" stroke="%s" stroke-width=".7" stroke-linejoin="round" d="%s"/><g fill="#fff" stroke="%s" stroke-width=".65">%s</g><path fill="%s" d="%s"/>' % (
        INK, ''.join(ink), INK, ''.join(thin), INK, ''.join(dots), INK, ''.join(star(*v) for v in st))
    save('vine', svg(130, 190, body))

def scroll(name, fill):
    # 굵은 먹선 위에 바탕색 선을 얹어 속이 빈 두 줄 소용돌이로 만든다
    h = swirl(24, 24, -4, 100, -.004, .150)
    P = [h, off(h, .30, 24, 46, .004, .20), swirl(24, 24, 215, 34, .03, .26)]
    P += [[(y, x) for x, y in p] for p in P]
    d = ''.join(line(p) for p in P)
    s = '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="%s" stroke-width="4.4" d="%s"/><path stroke="%s" stroke-width="2.9" d="%s"/></g>' % (INK, d, fill, d)
    save(name, svg(112, 112, s))

def damask():
    W, H = 120, 140; p = []
    def motif(cx, cy):
        for m in (1, -1):
            f = lambda pts: [(cx + m * (x - cx), y) for x, y in pts]
            for a in ((cx, cy + 34, -78, 70, .004, .115), (cx, cy + 34, -40, 52, -.02, -.17), (cx, cy + 34, 60, 36, .0, -.2)): p.append(pen(f(swirl(*a)), .8, 4.2))
            for x, y, a, L, w in ((cx + 9, cy - 4, -40, 17, 4), (cx + 17, cy + 16, 5, 15, 3.6)): p.append(petal(cx + m * (x - cx), y, a if m > 0 else 180 - a, L, w))
        p.append(petal(cx, cy - 8, -90, 24, 6))
    motif(W / 2, H / 4)
    for x in (0, W): motif(x, H * .75)
    save('damask', svg(W, H, '<path fill="#fff" fill-opacity=".42" d="%s"/>' % ''.join(p)))

def dots(name, g, c, ink=INK):
    H = len(g); W = len(g[0]); r = c * .33
    d = ''.join('M%g %ga%g %g 0 1 0 %g 0a%g %g 0 1 0 -%g 0' % (round(x * c + c / 2 - r, 2), y * c + c / 2, r, r, 2 * r, r, r, 2 * r) for y, row in enumerate(g) for x, v in enumerate(row) if v == 2)
    save(name, svg(W * c, H * c, '<path fill="%s" d="%s"/>' % (ink, d)))
def garland():
    g = G(97, 25)
    for s in (-1, 1):
        q = lambda a: math.radians(a if s > 0 else 180 - a)
        curve(g, lambda t: (48.5 + s * t, 14 - 5 * math.sin(t / 44 * math.pi * .55) + 1.3 * math.sin(t / 5)), 8, 45)
        flower5(g, 48.5 + s * 17, 10.5, 2.6)
        for bx, by, a, L, w in ((8, 17, 28, 11, 2.7), (23, 11, 38, 9, 2.1), (24, 9, -38, 9, 2.1), (33, 8.5, 32, 8, 1.8), (34, 8, -42, 7, 1.7)): leaf(g, 48.5 + s * bx, by, q(a), L, w)
    for y in range(4, 22):
        for x in range(39, 58): 
            if math.hypot(x + .5 - 48.5, (y + .5 - 13) / .92) < 9: g.g[y][x] = 0
    rose(g, 48.5, 13, 8.6, 3.4)
    return g.g
def trail():
    g = G(36, 9)
    curve(g, lambda t: (t, 4.5 + 1.5 * math.sin(2 * math.pi * t / 36)), 0, 36)
    for bx, by, a in ((13, 5, -38), (14, 5, 150), (31, 3.6, 35), (29, 3.6, -150)): leaf(g, bx, by, math.radians(a), 5, 1.6, False)
    for y in range(9):
        for x in range(1, 9):
            if math.hypot(x + .5 - 5, y + .5 - 4.5) < 4: g.g[y][x] = 0
    flower5(g, 5, 4.7, 2.3)
    return g.g

if __name__ == '__main__':
    flap(); vine(); scroll('scroll_pink', '#fff'); damask(); dots('dots_rose', garland(), 4); dots('dots_trail', trail(), 4); dots('card_dots', frame_n(3, 11), 8)

# 주주스 레터 십자수 꽃 무늬 만들기 (직접 만든 도형, 남의 무늬를 따라 그리지 않음).
# frame_*: 편지지 테두리. CSS border-image: url(art/st/frame_pink.svg) 72 40 round; border-width 36px 20px
# div_*: 가운데 장미 장식, trail_*: 섹션 제목 옆 가로 덩굴
# card_pink: 공유 카드(1080x1920) 테두리, 928x1520 그대로 그린다
# 주주스 레터 십자수 무늬 (직접 만든 도형). 칸 가운데 점마다 도형 안/테두리를 판정해서 땀을 놓는다.
import math
class G:
    def __init__(s,w,h): s.w,s.h=w,h; s.g=[[0]*w for _ in range(h)]
    def set(s,x,y,v):
        if 0<=x<s.w and 0<=y<s.h and v>s.g[y][x]: s.g[y][x]=v
    def each(s):
        for y in range(s.h):
            for x in range(s.w): yield x,y,x+0.5,y+0.5
def rose(G_,cx,cy,R,p=2.7,ry=0.92):
    for x,y,px,py in G_.each():
        dx=(px-cx); dy=(py-cy)/ry; d=math.hypot(dx,dy)
        if d>R: continue
        if d>R-1.0: G_.set(x,y,2); continue
        th=math.atan2(dy,dx)%(2*math.pi)
        s=(d - p*th/(2*math.pi))%p
        G_.set(x,y,2 if s<0.85 and d>0.6 else 1)
def leaf(G_,bx,by,ang,L,W,vein=True):
    ca,sa=math.cos(ang),math.sin(ang)
    for x,y,px,py in G_.each():
        u=(px-bx)*ca+(py-by)*sa; v=-(px-bx)*sa+(py-by)*ca
        if u<0 or u>L: continue
        t=u/L; w=W*math.sin(math.pi*t)**0.8*(1-0.2*t)
        if abs(v)>w: continue
        if abs(v)>w-0.95 or t>0.9: G_.set(x,y,2)
        elif vein and abs(v)<0.5 and t<0.75: G_.set(x,y,2)
        else: G_.set(x,y,1)
def curve(G_,f,t0,t1,n=400,wd=0.55):
    pts=[f(t0+(t1-t0)*i/n) for i in range(n+1)]
    for x,y,px,py in G_.each():
        if min((px-a)**2+(py-b)**2 for a,b in pts)<=wd*wd: G_.set(x,y,2)
def flower5(G_,cx,cy,r):
    for k in range(5):
        a=k*2*math.pi/5-math.pi/2; qx=cx+math.cos(a)*r; qy=cy+math.sin(a)*r; pr=r*0.7
        for x,y,px,py in G_.each():
            d=math.hypot(px-qx,py-qy)
            if d<=pr: G_.set(x,y,2 if d>pr-0.9 else 1)
    G_.set(int(cx),int(cy),2)
def dot(G_,x,y): G_.set(x,y,2)

def top_tile():  # 32 x 18, 덩굴은 y=9에서 들어와 y=9로 나간다
    g=G(32,18)
    curve(g,lambda t:(t,9+1.6*math.sin(2*math.pi*t/32)),0,32)
    leaf(g,9.5,9.8,math.radians(-150),6.4,2.5); leaf(g,22.5,8.2,math.radians(-30),6.4,2.5)
    leaf(g,10.0,10.3,math.radians(160),4.6,1.5); leaf(g,22.0,7.7,math.radians(20),4.6,1.5)
    rose(g,16,9,6.2)
    flower5(g,3.0,4.5,1.6); flower5(g,29.0,13.5,1.6)
    dot(g,6,14); dot(g,26,3)
    return g.g
def side_tile(): # 10 x 14 세로 덩굴
    g=G(10,14)
    curve(g,lambda t:(5+1.0*math.sin(2*math.pi*t/14),t),0,14)
    leaf(g,5.6,3.2,math.radians(-35),3.8,1.25,False); leaf(g,4.4,10.2,math.radians(-145),3.8,1.25,False)
    return g.g
def corner():    # 10 x 18 (왼쪽 위)
    g=G(10,18)
    def bz(t):
        t/=1.0; x=(1-t)**2*5+2*(1-t)*t*5+t*t*10.2; y=(1-t)**2*18+2*(1-t)*t*9+t*t*9
        return x,y
    curve(g,bz,0,1)
    flower5(g,4.8,5.0,2.0)
    return g.g
def divider():   # 60 x 15
    g=G(60,15)
    for sg in (-1,1):
        curve(g,lambda t,sg=sg:(30+sg*t,7.5+1.2*math.sin(2*math.pi*t/16)*(1-t/30)),0,27)
        leaf(g,30+sg*9.0,8.4,math.radians(90-sg*65) if sg>0 else math.radians(90+65),4.6,1.6)
        leaf(g,30+sg*16.5,6.6,math.radians(-35) if sg>0 else math.radians(-145),3.8,1.3)
        flower5(g,30+sg*24.5,7.5,1.4)
    rose(g,30,7.5,5.6)
    return g.g
def flipx(g): return [r[::-1] for r in g]
def flipy(g): return g[::-1]
def frame():
    T=top_tile(); Sd=side_tile(); C=corner()
    W=10+32+10; H=18+14+18; g=[[0]*W for _ in range(H)]
    def put(t,x0,y0):
        for y,r in enumerate(t):
            for x,v in enumerate(r):
                if v: g[y0+y][x0+x]=v
    put(C,0,0); put(flipx(C),42,0); put(flipy(C),0,32); put(flipx(flipy(C)),42,32)
    put(T,10,0); put(flipy(T),10,32); put(Sd,0,18); put(flipx(Sd),42,18)
    return g
def frame_n(nx,ny):  # 공유 카드용 큰 테두리: 위아래 덩굴 nx번, 옆 덩굴 ny번 반복
    T=top_tile(); Sd=side_tile(); C=corner()
    W=10+32*nx+10; H=18+14*ny+18; g=[[0]*W for _ in range(H)]
    def put(t,x0,y0):
        for y,r in enumerate(t):
            for x,v in enumerate(r):
                if v: g[y0+y][x0+x]=v
    put(C,0,0); put(flipx(C),W-10,0); put(flipy(C),0,H-18); put(flipx(flipy(C)),W-10,H-18)
    for i in range(nx): put(T,10+32*i,0); put(flipy(T),10+32*i,H-18)
    for i in range(ny): put(Sd,0,18+14*i); put(flipx(Sd),W-10,18+14*i)
    return g
def svg(g,c,co,cf):
    H=len(g); W=len(g[0]); out=[]
    for y,r in enumerate(g):
        for x,v in enumerate(r):
            if v: out.append('<rect x="%g" y="%g" width="%g" height="%g" fill="%s"/>'%(x*c+c*.15,y*c+c*.15,c*.7,c*.7,co if v==2 else cf))
    return '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>'%(W*c,H*c,W*c,H*c,''.join(out))
def svgp(g,c,co,cf):
    H=len(g); W=len(g[0]); po=[]; pf=[]; q=round(c*.75)  # 땀 크기: 칸 4px → 3px
    for y,r in enumerate(g):
        for x,v in enumerate(r):
            if v: (po if v==2 else pf).append('M%d %dh%dv%dh-%dz'%(x*c,y*c,q,q,q))
    return '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="-.5 -.5 %d %d"><path fill="%s" d="%s"/><path fill="%s" d="%s"/></svg>'%(W*c,H*c,W*c,H*c,cf,''.join(pf),co,''.join(po))

if __name__=='__main__':
    # 사용: python3 scripts/stitch.py  → art/st/*.svg 다시 만들기
    import os
    PINK=('#E58AAB','#F8D0DE'); GRAY=('#A9A29A','#DDD8D1')
    F=frame(); D=divider(); trail=[list(r) for r in zip(*side_tile())]
    os.makedirs('art/st',exist_ok=True)
    for k,(g,col) in {'frame_pink':(F,PINK),'frame_gray':(F,GRAY),'div_pink':(D,PINK),'div_gray':(D,GRAY),'trail_gray':(trail,GRAY),'trail_pink':(trail,PINK)}.items():
        open('art/st/%s.svg'%k,'w').write(svgp(g,4,*col)); print(k)
    # 공유 카드(1080x1920) 테두리: 116x190칸, 칸 8px = 928x1520
    open('art/st/card_pink.svg','w').write(svgp(frame_n(3,11),8,*PINK)); print('card_pink')

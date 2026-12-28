"""Makes every fruit of every skin collection from the fruit's own picture:  python3 tools/skins.py [skin ...] [--fruit id ...]
A new fruit needs nothing special: add it to js/levels.js with its img/<id>.webp, run this again, and it has all seven looks.
The picture keeps its size and place, so a skin never changes how the game plays. FIT holds small hand-made corrections."""
import cv2, numpy as np, os, sys, re, math, zlib
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE);N=600
FRUITS=re.findall(r"\{ id: '(\w+)'",open(ROOT+'/js/levels.js').read())
G=lambda x,s:cv2.GaussianBlur(x,(0,0),s)
clip=lambda x:np.clip(x,0,1)
mix=lambda a,b,t:a*(1-t)+b*t
step=lambda x,a,b:(lambda t:t*t*(3-2*t))(clip((x-a)/(b-a)))
hexc=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
LUM=np.array([.3,.59,.11],np.float32)
YY,XX=np.mgrid[0:N,0:N].astype(np.float32)
def ramp(v,stops):
    xs=[s[0] for s in stops];return np.dstack([np.interp(v,xs,[hexc(s[1])[c] for s in stops]) for c in range(3)]).astype(np.float32)
def noise(seed,s):
    r=np.random.RandomState(seed).rand(N,N).astype(np.float32);n=G(r,s);return (n-n.min())/(n.max()-n.min())
class Fruit:
    def __init__(s,id,scale=1.,dy=0):
        im=np.asarray(Image.open(f'{ROOT}/img/{id}.webp').convert('RGBA').resize((N,N),Image.LANCZOS)).astype(np.float32)/255
        im[...,:3]*=im[...,3:]
        if scale!=1 or dy: im=cv2.warpAffine(im,np.float32([[scale,0,N/2*(1-scale)],[0,scale,(N-6)*(1-scale)+dy]]),(N,N),flags=cv2.INTER_AREA)
        s.id=id;s.i=FRUITS.index(id);s.seed=zlib.crc32(id.encode())%9999;s.a=clip(im[...,3]);s.c=clip(im[...,:3]/np.maximum(s.a,1e-3)[...,None])
        s.L=s.c@LUM;s.m=(s.a>.5).astype(np.uint8);s.d=cv2.distanceTransform(s.m,cv2.DIST_L2,5)
        hsv=cv2.cvtColor(s.c,cv2.COLOR_RGB2HSV);s.h,s.s=hsv[...,0],hsv[...,1]
        line=step(s.L,.34,.12)*s.a if id not in('elderberry','zucchini') else step(s.L,.2,.06)*s.a
        s.line=line
        s.leaf=G(((s.h>75)&(s.h<165)&(s.s>.35)).astype(np.float32),3)*s.a
        # the main body: the largest circle that fits, away from leaves
        body=s.m.copy();
        if id not in('grapes','honeydew','watermelon','zucchini','kiwi','ugli'): body[(s.leaf>.5)]=0
        body=cv2.morphologyEx(body,cv2.MORPH_CLOSE,np.ones((13,13)));dd=cv2.distanceTransform(body,cv2.DIST_L2,5);y,x=np.unravel_index(dd.argmax(),dd.shape);s.x,s.y,s.r=float(x),float(y),float(dd.max())
        if id in FIT: s.x,s.y,s.r=[v*(scale if k<3 else 1) for k,v in enumerate(FIT[id])];s.x+=N/2*(1-scale);s.y+=(N-6)*(1-scale)+dy
        # soft relief of the drawing, for light that follows its forms
        h=np.sqrt(np.minimum(s.d,70)/70)*60+G(s.L*s.a,5)*26;h=G(h.astype(np.float32),4);gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8
        z=1/np.sqrt(gx*gx+gy*gy+.55);s.nx,s.ny,s.nz=-gx*z,-gy*z,z*.74
        s.lit=lambda lx,ly,lz:(s.nx*lx+s.ny*ly+s.nz*lz)/math.sqrt(lx*lx+ly*ly+lz*lz)
        s.rim=step(s.d,26,2)*s.a
# main body x, y, r on the 600 grid, where the automatic circle is not the best place
FIT={'banana':(330,330,120),'cherry':(150,425,125),'dragonfruit':(270,330,170),'elderberry':(300,400,170),'grapes':(280,320,170),'raspberry':(300,190,130),'ximenia':(215,440,110),'victoriaplum':(165,350,150),'pineapple':(300,440,150),'zucchini':(300,320,115),'fig':(220,310,170),'indianfig':(255,280,165),'quince':(300,400,190),'cherry2':(0,0,0)}
def over(base,top,a):                     # premultiplied canvas (N,N,4) with a picture on it
    base[...,:3]=base[...,:3]*(1-a[...,None])+top*a[...,None];base[...,3]=base[...,3]*(1-a)+a;return base
def canvas(c,a): return np.dstack([clip(c)*a[...,None],a]).astype(np.float32)
_p={}
def prop(cv,name,x,y,w,rot=0,flip=False,clipto=None,op=1):
    if name not in _p: _p[name]=np.asarray(Image.open(f'{HERE}/props/{name}.png').convert('RGBA')).astype(np.float32)/255
    p=_p[name][:, ::-1] if flip else _p[name];h0,w0=p.shape[:2];k=w/w0;q=p.copy();q[...,:3]*=q[...,3:]
    M=cv2.getRotationMatrix2D((w0/2,h0/2),rot,k);M[0,2]+=x-w0/2;M[1,2]+=y-h0/2
    q=clip(cv2.warpAffine(np.ascontiguousarray(q),M,(N,N),flags=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC))*op
    if clipto is not None: q*=clipto[...,None]
    sh=G(np.roll(q[...,3],(8,3),(0,1)),6)*.32*cv2.min(cv[...,3],1);cv[...,:3]*=(1-sh)[...,None]
    return cv*(1-q[...,3:])+q
def spark(cv,x,y,r,col='#ffffff',glow=.6):
    dx,dy=np.abs(XX-x)/r,np.abs(YY-y)/r;s=clip((1-np.sqrt(dx+1e-6)-np.sqrt(dy+1e-6))*9+.2);s=np.where((dx<1)&(dy<1),clip(s),0);g=np.exp(-((XX-x)**2+(YY-y)**2)/(r*.42)**2)*glow
    return over(cv,hexc(col),clip(np.maximum(G(s.astype(np.float32),.8),g)))
def emptiest(f,skip=()):                   # which corner has the most room for a small extra
    C={'bl':(105,490),'br':(495,490),'tr':(495,110),'tl':(105,110)};return min((k for k in C if k not in skip),key=lambda k:f.a[max(0,C[k][1]-90):C[k][1]+90,max(0,C[k][0]-90):C[k][0]+90].mean()),C

def summer(id):
    f=Fruit(id,.9);hsv=cv2.cvtColor(f.c,cv2.COLOR_RGB2HSV);hsv[...,1]=clip(hsv[...,1]*1.12);hsv[...,2]=clip(hsv[...,2]**.86);c=cv2.cvtColor(hsv,cv2.COLOR_HSV2RGB)
    sun=clip(1-((XX-90)**2+(YY-60)**2)**.5/720);c=clip(c+(sun*.2*(1-f.line))[...,None]*hexc('#ffc45c'));cv=canvas(c,f.a)
    k,C=emptiest(f,('tl',));e=['s0','s1','s3','s2','s5','s4'][f.i%6]
    if e=='s2': cv=prop(cv,'s2',f.x-f.r*.35,max(72,f.y-f.r*.93),max(210,f.r*1.45),14)
    elif e in('s1','s4'):                                                      # the parasol stands behind the fruit
        back=prop(np.zeros_like(cv),e,455,150,275,-24);cv=back*(1-cv[...,3:])+cv
    else:
        x,y=[v+(w-v)*.16 for v,w in zip(C[k],(f.x,f.y))];cv=prop(cv,e,min(x,500),max(98,min(y,500)),186,10)
    return prop(cv,['g0','g1','g2','g3','g4'][f.i%5],f.x,f.y-f.r*.08,max(228,min(f.r*1.76,335)),5)
def halloween(id):
    f=Fruit(id,.86);night=step(YY,120,620);c=f.c*mix(np.ones(3,np.float32),hexc('#a58be0'),(.30+.42*night)[...,None]);c=clip(c*1.06)
    r1=clip(f.lit(-1,-.2,.15))**2*f.rim;r2=clip(f.lit(1,.4,.1))**2*f.rim;c=clip(c+r1[...,None]*hexc('#ff8a1f')*.95+r2[...,None]*hexc('#a45cff')*.95);cv=canvas(c,f.a)
    e=['h0','h1','h2','h3'][f.i%4];w=max(235,min(f.r*1.6,290));hx,hy,rot=HAT.get(id,(f.x-f.r*.36,f.y-f.r*.98,16));w=HATW.get(id,w)
    k,C=emptiest(f,('tl','tr'));x,y=C[k]
    if e=='h2': cv=prop(cv,'h2',f.x+f.r*.36,f.y+f.r*.34,f.r*1.12,0,True,f.a)
    else: cv=prop(cv,e,min(max(x,115),485),y,{'h0':215,'h1':165,'h3':165}[e],-8 if x>300 else 8)
    return prop(cv,['w0','w1','w2'][f.i%3],max(w*.5,hx),max(w*.53,hy-w*.27),w,rot)
HAT={'pineapple':(205,250,24),'banana':(215,250,26),'cherry':(165,335,12),'raspberry':(250,130,14),'strawberry':(215,190,18),'dragonfruit':(200,225,22),'elderberry':(250,235,14),'indianfig':(250,170,10),'zucchini':(210,300,30),'ximenia':(215,330,10),'grapes':(215,190,18),'quince':(225,260,18),'fig':(180,240,20),'jackfruit':(230,220,24)}
HATW={'pineapple':230,'cherry':250,'ximenia':230,'raspberry':250,'zucchini':250,'banana':270}

def chocolate(id):
    f=Fruit(id);f.x,f.y,f.r=CHOC.get(id,(f.x,f.y,f.r));r=f.r;kind=f.i%3;R=np.random.RandomState(f.seed)
    low=f.y+r*.02;x0=np.arange(N);edge=low+14*np.sin(x0/47+f.seed)+8*np.sin(x0/21+f.seed*2)
    drip=np.zeros(N);x=f.x-r*1.6
    while x<f.x+r*1.6:
        w=R.uniform(17,30);l=R.uniform(20,r*.62);drip=np.maximum(drip,l*np.sqrt(clip(1-((x0-x)/w)**2)));x+=w*R.uniform(1.7,2.7)
    top=f.y-r*TOP.get(id,.93);arc=top+((XX-f.x)/r)**2*r*.16
    cover=((YY<(edge+drip)[None,:].astype(np.float32))&(YY>arc)).astype(np.float32)*(1-(f.leaf>.45)*(id not in('watermelon','zucchini','kiwi','grapes','honeydew')))
    cover=(G(cover*f.m,4.5)>.5).astype(np.float32);cover=cv2.morphologyEx(cover,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(19,19)));m=G(cover,1.3)*f.a
    dc=cv2.distanceTransform((cover>.5).astype(np.uint8),cv2.DIST_L2,5);h=G((np.sqrt(np.minimum(dc,24)/24)*22).astype(np.float32),3)+G(f.L*f.a,7)*30;gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8
    light=clip(.52+(-gx*.55-gy*.75)*-.55*-1);form=G(f.L,9);v=clip(.18+.5*light+.34*(form-form[f.m>0].mean())+.12*(1-YY/N)-.30*G(f.line,1.2))
    pal=[[(0,'#2a0f05'),(.3,'#5a2711'),(.55,'#8a4422'),(.8,'#b9683a'),(1,'#f3c69d')],[(0,'#160703'),(.3,'#33150a'),(.55,'#572a17'),(.8,'#8a4c2e'),(1,'#e6b796')],[(0,'#8a5a2c'),(.3,'#d9b27c'),(.55,'#f6dfb4'),(.8,'#fff3d8'),(1,'#ffffff')]][kind]
    choc=ramp(v,pal);spec=step(light,.80,.95)*step(dc,3,9)*.8;choc=clip(choc+(G(spec.astype(np.float32),1.6)*.75)[...,None])
    gl=np.exp(-(((XX-f.x+r*.42)*.8+(YY-f.y+r*.55)*.6)/(r*.30))**2-(((XX-f.x+r*.42)*-.6+(YY-f.y+r*.55)*.8)/(r*.10))**2);choc=clip(choc+(gl*.62)[...,None])
    c=f.c*(1-.38*G(np.roll(m,9,0),7)*(1-m))[...,None];c=mix(c,choc,m[...,None])
    ed=clip(G(cover,2.4)-G(cv2.erode(cover,np.ones((7,7))),1.6))*(1-step(dc,2,9))*.55*f.a;c=c*(1-ed[...,None]*.8);cv=canvas(c,f.a)
    cols=['#ff5d8f','#ffd23f','#4fc3f7','#8be05a','#ffffff','#b98cff'] if kind!=2 else ['#ff4f7d','#22b5c9','#8b5cf0','#ff9330','#5b2c14','#4caf50'];pts=[];ok=(dc>13)
    for _ in range(4000):
        px,py=R.uniform(0,N),R.uniform(0,N)
        if ok[int(py),int(px)] and all((px-q)**2+(py-w)**2>37**2 for q,w in pts): pts.append((px,py))
        if len(pts)>=26: break
    for j,(px,py) in enumerate(pts):
        an=R.uniform(0,3.14);d=(math.cos(an)*9,math.sin(an)*9);t=clip(((XX-px)*d[0]+(YY-py)*d[1])/81/2+.5)
        dist=np.hypot(XX-(px-d[0]+2*d[0]*t),YY-(py-d[1]+2*d[1]*t));cv=over(cv,np.zeros(3),clip(8.6-dist)*.45);cv=over(cv,hexc(cols[j%6]),clip(6.4-dist));cv=over(cv,np.ones(3),clip(2.2-np.hypot(XX-px+2,YY-py+3))*.8)
    return cv
TOP={'pineapple':1.0,'strawberry':1.05,'banana':1.35,'elderberry':.8,'dragonfruit':.8,'quince':1.42,'lemon':1.2,'mango':1.12,'indianfig':1.15,'honeydew':1.1,'orange':1.1,'nectarine':1.2,'jackfruit':1.2,'tangerine':1.1,'fig':1.25,'yuzu':1.05,'apple':1.0,'ugli':1.1,'victoriaplum':1.0,'grapes':.55}
CHOC={'raspberry':(300,300,290),'watermelon':(250,250,235),'zucchini':(255,320,185),'kiwi':(235,235,205),'ximenia':(280,360,190),'cherry':(300,415,275),'grapes':(280,290,230),'victoriaplum':(220,330,215)}

def pixel(id):
    f=Fruit(id);K=30;im=np.dstack([f.c*f.a[...,None],f.a]);s=cv2.resize(im,(K,K),interpolation=cv2.INTER_AREA);a=s[...,3]>.45;c=clip(s[...,:3]/np.maximum(s[...,3:],1e-3))
    hsv=cv2.cvtColor(c,cv2.COLOR_RGB2HSV);hsv[...,1]=clip(hsv[...,1]*1.22);hsv[...,2]=clip((hsv[...,2]-.04)*1.16);c=cv2.cvtColor(hsv,cv2.COLOR_HSV2RGB)
    px=c[a].astype(np.float32);cv2.setRNGSeed(7);_,lab,cen=cv2.kmeans(px,11,None,(3,60,.001),4,cv2.KMEANS_PP_CENTERS);q=np.zeros_like(c);q[a]=cen[lab.ravel()]
    q=np.round(q*15)/15;inner=cv2.erode(a.astype(np.uint8),np.array([[0,1,0],[1,1,1],[0,1,0]],np.uint8),borderValue=0)>0;edge=a&~inner
    out=np.zeros((K+2,K+2,4),np.float32);A=np.pad(a,1).astype(np.uint8);ring=(cv2.dilate(A,np.array([[0,1,0],[1,1,1],[0,1,0]],np.uint8))>0)&(A==0)
    d=np.where(edge[...,None],q*.62+hexc('#2a1030')*.10,q);l=(d@LUM);yy,xx=np.mgrid[0:K,0:K];x,y,r=f.x/N*K,f.y/N*K,f.r/N*K
    lo=inner&(((xx-x)*.6+(yy-y)*.8)>r*.62);d=np.where((lo&((xx+yy)%2==0))[...,None],d*.80,d)       # classic checker shading on the dark side
    for ox,oy in((0,0),(1,0),(0,1)):
        u,v=int(x-r*.48)+ox,int(y-r*.5)+oy
        if 0<=u<K and 0<=v<K and inner[v,u]: d[v,u]=1
    out[1:-1,1:-1,:3]=d*a[...,None];out[1:-1,1:-1,3]=a;out[ring]=[*hexc('#2b1233'),1];return np.kron(out,np.ones((N//(K+2)+1,)*2+(1,)))[:N//(K+2)*(K+2)+(K+2)]

def gummy(id):
    f=Fruit(id);w=f.a*(1-clip(f.line*1.4))+1e-3;blur=lambda s:np.dstack([G(f.c[...,k]*w,s) for k in range(3)])/G(w.astype(np.float32),s)[...,None]
    col=blur(9)*.62+blur(3.2)*.38;hsv=cv2.cvtColor(clip(col).astype(np.float32),cv2.COLOR_RGB2HSV);hsv[...,1]=clip(hsv[...,1]*1.25+.10*(hsv[...,1]>.12));hsv[...,2]=clip(hsv[...,2]*.86+.24);col=cv2.cvtColor(hsv,cv2.COLOR_HSV2RGB)
    a=step(G(f.a,5),.36,.60);d=cv2.distanceTransform((a>.5).astype(np.uint8),cv2.DIST_L2,5);groove=G(f.line*step(d,6,16),3.4);h=G((np.sqrt(np.minimum(d,58)/58)*62).astype(np.float32),6)-groove*17
    gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8;z=1/np.sqrt(gx*gx+gy*gy+.6);nx,ny,nz=-gx*z,-gy*z,z*.77
    lit=clip((-nx*.5-ny*.65)*1+nz*0);deep=clip(nx*.5+ny*.7);edge=step(d,20,0)
    c=col*(.80+.10*nz)[...,None];c=c*(1-.34*groove)[...,None];c=c*(1-.30*lit*edge)[...,None];c=clip(c+deep[...,None]*(col*.62+.20)*1.15)          # light collects on the far side, as it does inside a jelly
    c=c*(1-.30*step(d,7,0))[...,None];spec=step(clip(-nx*.52-ny*.66+nz*.54),.955,.992)*step(d,5,13);c=clip(c+(G(spec.astype(np.float32),1.5)*.92)[...,None])
    gl=np.exp(-((((XX-f.x+f.r*.40)*.80-(YY-f.y+f.r*.56)*.6)/(f.r*.27))**2+(((XX-f.x+f.r*.40)*.6+(YY-f.y+f.r*.56)*.8)/(f.r*.075))**2)**2);c=clip(c+(gl*.80*a)[...,None])
    b=noise(f.seed,3);bub=step(b,.80,.86)*step(d,18,30);c=clip(c+(bub*.10)[...,None]);return canvas(c,a*(.86+.14*edge))

def frozen(id):
    f=Fruit(id,.93,-22);L=clip((f.L-.08)*1.1);ice=ramp(L,[(0,'#123a78'),(.25,'#2f7fc8'),(.5,'#74c4f2'),(.75,'#bfeaff'),(1,'#ffffff')]);hs=cv2.cvtColor(f.c,cv2.COLOR_RGB2HSV);hs[...,1]=clip(hs[...,1]*1.15);c=mix(cv2.cvtColor(hs,cv2.COLOR_HSV2RGB),ice,.30);c=clip(c*.93+.09*hexc('#9fe2ff'))
    n=noise(f.seed,7)*.6+noise(f.seed+1,2.2)*.4;fr=step(f.rim*.95+n*.85,.98,1.35);c=mix(c,np.ones(3,np.float32)*[.93,.985,1],(fr*.82)[...,None])
    R0=np.random.RandomState(f.seed+5);P0=np.stack([f.x+R0.uniform(-1.3,1.3,11)*f.r,f.y+R0.uniform(-1.3,1.3,11)*f.r],1);D=np.stack([np.hypot(XX-a,YY-b) for a,b in P0]);o=D.argmin(0);two=np.sort(D,0)
    fac=R0.uniform(-.07,.13,11).astype(np.float32)[o];c=clip(c+(G(fac,1.2)*f.a)[...,None]);seam=step(two[1]-two[0],7,1)*(1-f.line);c=clip(c+(seam*.22)[...,None])          # facets in the ice
    c=mix(c,hexc('#5ab4f0'),(.04+.17*step(YY,f.y-f.r,f.y+f.r))[...,None])
    R=np.random.RandomState(f.seed);cr=np.zeros((N,N),np.float32)
    for _ in range(1):
        p=np.array([f.x+R.uniform(-.7,.7)*f.r,f.y+R.uniform(-.3,.8)*f.r]);an=R.uniform(0,6.3)
        for _ in range(7): q=p+np.array([math.cos(an),math.sin(an)])*R.uniform(18,34);cv2.line(cr,tuple(int(v) for v in p),tuple(int(v) for v in q),1.,3,cv2.LINE_AA);p=q;an+=R.uniform(-.8,.8)
    c=clip(c+(cr*.42*(1-f.line))[...,None]);t=34+16*np.sin(np.arange(N)/33+f.seed)+R.rand(N)*2;src=np.zeros((N,N),np.float32)
    first=np.where(f.m.any(0),f.m.argmax(0),N).astype(np.float32);dep=YY-G(first[None,:].repeat(3,0),7)[1][None,:];drip=np.zeros(N)
    x=10
    while x<N: w=R.uniform(12,22);drip=np.maximum(drip,R.uniform(10,46)*clip(1-np.abs((np.arange(N)-x)/w))**1.1);x+=w*2.1
    snow=((dep>-2)&(dep<t*.72+drip)).astype(np.float32)*f.m;snow=G(snow,2.2);snow=step(snow,.35,.65)*f.a;low=G(np.roll(snow,-9,0),5);c=c*(1-.28*G(np.roll(snow,8,0),5)*(1-snow))[...,None];sn=mix(hexc('#b7dcf7'),np.ones(3,np.float32),(clip(low*1.05))[...,None]);c=mix(c,sn,(snow*.96)[...,None])
    spec=step(f.lit(-.55,-.72,.55),.93,.99)*(1-f.line)*step(f.d,6,14);c=clip(c+(G(spec.astype(np.float32),1.6)*.65)[...,None]);cv=canvas(c,f.a)
    last=np.where(f.m.any(0),N-1-f.m[::-1].argmax(0),-1);base=last.max();cand=[x for x in range(40,N-40,1) if last[x]>base-70];x=min(cand)+R.uniform(12,36)
    while x<max(cand)-6:                                                                       # icicles along the lower edge
        l=R.uniform(30,64);w=R.uniform(13,20);y0=last[int(x)]-7;l=min(l,N-3-y0);k=clip((YY-y0)/max(l,1));ww=w*(1-k)**.8;s=clip(ww-np.abs(XX-x)+.5)*(YY>=y0)*(YY<=y0+l);o=clip(ww+3.5-np.abs(XX-x)+.5)*(YY>=y0)*(YY<=y0+l+3);cv=over(cv,hexc('#2f78bd'),o*.9);cv=over(cv,mix(hexc('#8fd3f8'),np.ones(3),clip(.5-(XX-x)/w*.6)[...,None]),s);x+=w*R.uniform(4,7.5)
    for q in range(2):                                                                         # snowflakes
        an=R.uniform(0,6.3);px,py=f.x+math.cos(q*2.6+.7)*f.r*.52,f.y+math.sin(q*2.6+.7)*f.r*.42;fl=np.zeros((N,N),np.float32);S=34-8*q
        for j in range(6):
            t=an+j*math.pi/3;u=np.array([math.cos(t),math.sin(t)]);e=np.array([px,py])+u*S;P=lambda v:tuple(int(round(w*8)) for w in v);cv2.line(fl,P((px,py)),P(e),1.,5,cv2.LINE_AA,3)
            for g in(.55,.80):
                b=np.array([px,py])+u*S*g
                for sg in(-1,1): t2=t+sg*.95;cv2.line(fl,P(b),P(b+np.array([math.cos(t2),math.sin(t2)])*S*.26),1.,4,cv2.LINE_AA,3)
        cv=over(cv,hexc('#2f7fc8'),clip(G(cv2.dilate(fl,np.ones((5,5))),1))*.45);cv=over(cv,np.ones(3),clip(fl))
    glow=G(cv[...,3],13)*(1-cv[...,3])*.62;cv[...,:3]+=glow[...,None]*hexc('#8fe0ff');cv[...,3]+=glow
    return spark(spark(cv,f.x-f.r*.55,f.y-f.r*.5,34),f.x+f.r*.7,f.y+f.r*.45,26)

def golden(id):
    f=Fruit(id);L=f.L;w=f.a+1e-3;loc=G(L*f.a,26)/G(w.astype(np.float32),26);det=L-loc;base=(loc-loc[f.m>0].mean())*.35
    dif=f.lit(-.45,-.68,.58);ref=f.ny*.9+f.nx*.35;band=.5+.5*np.sin(ref*7.5+1.2)
    v=.53+det*.74+base+(dif-.62)*.34+(band-.5)*.24*step(f.d,4,16);v=v-.46*clip(f.line)-.16*step(f.d,5,0);v=clip(v)
    g=ramp(v,[(0,'#4a2203'),(.14,'#8a4a06'),(.30,'#c27a0e'),(.46,'#dc9a17'),(.60,'#f7c535'),(.74,'#ffe37c'),(.88,'#fff6cb'),(1,'#ffffff')])
    pale=ramp(v,[(0,'#2f2404'),(.14,'#5b4a08'),(.30,'#8f7c14'),(.46,'#c4b02c'),(.60,'#e6d65a'),(.74,'#f8f0a0'),(.88,'#fffbd8'),(1,'#ffffff')]);rose=ramp(v,[(0,'#541c05'),(.14,'#99440e'),(.30,'#cf741f'),(.46,'#ea9330'),(.60,'#fbb94e'),(.74,'#ffd98e'),(.88,'#fff2d4'),(1,'#ffffff')])
    warm=G((((f.h<22)|(f.h>300))&(f.s>.35)).astype(np.float32),5);c=mix(mix(g,rose,(warm*.35)[...,None]),pale,(f.leaf*.6)[...,None])
    spec=step(f.lit(-.52,-.70,.55),.90,.985)*(1-f.line)*step(f.d,5,14);c=clip(c+(G(spec.astype(np.float32),2)*.75)[...,None]);cv=canvas(c,f.a)
    glow=G(f.a,11)*(1-f.a)*.45;cv[...,:3]+=glow[...,None]*hexc('#ffd65a');cv[...,3]+=glow
    R=np.random.RandomState(f.seed);cv=spark(cv,f.x-f.r*.52,f.y-f.r*.56,52,'#ffffff');cv=spark(cv,f.x+f.r*.62,f.y+f.r*.30,34,'#fffbe0');return spark(cv,f.x+f.r*R.uniform(-.2,.2),f.y+f.r*.72,24,'#fffbe0')
SKINS=dict(summer=summer,chocolate=chocolate,pixel=pixel,gummy=gummy,halloween=halloween,frozen=frozen,golden=golden)
def make(skin,id,out):
    cv=np.clip(SKINS[skin](id),0,1);a=cv[...,3];rgb=np.clip(cv[...,:3]/np.maximum(a,1e-3)[...,None],0,1);im=np.dstack([cv[...,:3],a]).astype(np.float32)
    if skin=='pixel':
        k=cv.shape[0]//32;s=cv[k//2::k,k//2::k][:32,:32];s=np.kron(s,np.ones((9,9,1)));p=Image.new('RGBA',(300,300));p.paste(Image.fromarray((s*255+.5).astype(np.uint8),'RGBA'),(6,6));p.save(out,lossless=True,quality=100);return
    im=cv2.resize(im,(300,300),interpolation=cv2.INTER_AREA);a=im[...,3:];rgb=np.clip(im[...,:3]/np.maximum(a,1e-3),0,1);Image.fromarray((np.dstack([rgb,a])*255+.5).astype(np.uint8),'RGBA').save(out,quality=86,method=6)
if __name__=='__main__':
    A=sys.argv[1:];fr=A[A.index('--fruit')+1:] if '--fruit' in A else FRUITS;sk=[a for a in(A[:A.index('--fruit')] if '--fruit' in A else A)] or list(SKINS)
    from concurrent.futures import ProcessPoolExecutor
    J=[(s,i,f'{ROOT}/img/skins/{s}/{i}.webp') for s in sk for i in fr];[os.makedirs(f'{ROOT}/img/skins/{s}',exist_ok=True) for s in sk]
    with ProcessPoolExecutor() as ex: list(ex.map(make,*zip(*J)))
    print(len(J),'pictures')

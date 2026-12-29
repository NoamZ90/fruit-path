import re,sys,time,functools
print=functools.partial(print,flush=True)
from playwright.sync_api import sync_playwright
G=open('js/game.js').read().replace('self.FruitPath = {','self.T = s => eval(s);\nself.FruitPath = {')
DPR=2 if sys.platform=='darwin' else 1
REC="()=>{window.FR=[];let p=performance.now();const t0=p;window.GO=true;const f=()=>{const n=performance.now();FR.push([Math.round(p-t0),Math.round(n-p)]);p=n;if(GO)requestAnimationFrame(f)};requestAnimationFrame(f)}"
with sync_playwright() as p:
    b=p.webkit.launch(headless='head' not in sys.argv);print(b.version)
    for n in range(2):
        g=b.new_context(viewport={'width':390,'height':844},device_scale_factor=DPR,service_workers='block').new_page();g.route(re.compile(r'js/game\.js'),lambda r:r.fulfill(body=G,content_type='text/javascript'))
        g.set_default_timeout(20000);g.on('request',lambda r:print('  req',round(time.time()-T0,1),r.url[-40:]) if n==0 else 0);T0=time.time();g.goto('http://localhost:8150/?offline',wait_until='commit');print('commit',round(time.time()-T0,1));g.wait_for_function('!!self.FruitPath');print('game',round(time.time()-T0,1));g.wait_for_timeout(3000);g.evaluate("document.querySelectorAll('[role=dialog]').forEach(d=>d.hidden=true);T('save.unlocked=150')")
        if n: 
            for w in range(6): print('roadOf',w+1,g.evaluate("w=>{const t=performance.now();T('roadOf('+w+')');return Math.round(performance.now()-t)}",w),'ms')
        def run(n,js,ms=2600):
            g.evaluate(REC);j=g.evaluate("s=>new Promise(r=>setTimeout(()=>{const t=performance.now();T(s);r(Math.round(performance.now()-t))},100))",js);g.wait_for_timeout(ms);f=g.evaluate('GO=false,FR');w=[x for x in f if x[0]<2300]
            print(f'{n:14} script {j:4} ms  frames {len(w):3}  worst {sorted((x[1] for x in w),reverse=True)[:5]}  lost {sum(max(0,x[1]-17) for x in w)}')
        run('play','$("play").click()')
        for w in (1,2,5,1): run(f'to world {w+1}',f'travel({w})')
        run('to menu','show("menu")');run('play again','$("play").click()')
        print('layers',g.evaluate("document.querySelectorAll('#mapWorld *').length"))
    b.close()

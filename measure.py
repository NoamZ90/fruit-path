import sys,time,functools
from playwright.sync_api import sync_playwright
print=functools.partial(print,flush=True)
REC="()=>{window.FR=[];let p=performance.now();const t0=p;window.GO=true;const f=()=>{const n=performance.now();FR.push([Math.round(p-t0),Math.round(n-p)]);p=n;if(GO)requestAnimationFrame(f)};requestAnimationFrame(f)}"
with sync_playwright() as p:
    b=p.webkit.launch()
    for d in ('old','new','old','new'):
        g=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2 if sys.platform=='darwin' else 1).new_page();g.set_default_timeout(30000)
        g.goto(f'http://127.0.0.1:8150/{d}/index.html?offline',wait_until='commit');time.sleep(5);g.evaluate("document.querySelectorAll('[role=dialog]').forEach(d=>d.hidden=true);T('save.unlocked=150')")
        def run(n,js,ms=2600):
            g.evaluate(REC);j=g.evaluate("s=>new Promise(r=>setTimeout(()=>{const t=performance.now();T(s);r(Math.round(performance.now()-t))},100))",js);time.sleep(ms/1000);f=g.evaluate('GO=false,FR');w=[x for x in f if x[0]<2300]
            print(f'{d} {n:12} script {j:4} ms frames {len(w):3} worst {sorted((x[1] for x in w),reverse=True)[:5]} lost {sum(max(0,x[1]-17) for x in w)}')
        run('play','$("play").click()')
        for w in (1,2,5): run(f'world {w+1}',f'travel({w})')
        run('to menu','show("menu")');run('play again','$("play").click()')
    b.close()

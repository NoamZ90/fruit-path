"""Cuts two kinds of small parts for the maps, from outlines drawn by hand over the painted maps. Run once, or after changing an outline: python3 tools/map_parts.py
falls:   img/map<world>-fall<n>.webp, the exact shape of the falling water, through which the moving white lines are seen (and the boxes for js/worlds.js)
hammock: img/map5-hammock.webp, and the map without it, so that it can swing"""
import pathlib, sys, cv2, numpy as np
from PIL import Image, ImageDraw, ImageFilter
root = pathlib.Path(__file__).resolve().parent.parent
def outline(w, h, polys, z, holes=()):
    m = Image.new('L', (round(w * z * 4), round(h * z * 4))); d = ImageDraw.Draw(m)
    for p in polys: d.polygon([(x * z * 4, y * z * 4) for x, y in p], fill=255)
    for p in holes: d.polygon([(x * z * 4, y * z * 4) for x, y in p], fill=0)
    return m.resize((round(w * z), round(h * z)), Image.LANCZOS)
FALLS = {  # world: (left, top, units per point, outlines)
  1: (734, 984, 2, [[(152,170),(240,178),(322,170),(314,250),(307,350),(302,450),(299,520),(285,528),(262,540),(240,552),(200,556),(165,522),(130,507),(110,512),(90,512),(95,430),(105,340),(118,250),(133,190)]]),
  2: (662, 940, 2, [[(150,120),(300,128),(452,128),(438,180),(432,280),(428,400),(385,440),(365,480),(355,540),(350,588),(340,580),(300,568),(255,590),(215,562),(170,590),(145,615),(130,592),(96,590),(100,560),(112,420),(125,280),(138,170)]]),
  3: (656, 900, 2, [[(190,110),(395,105),(398,200),(400,345),(330,345),(280,350),(230,330),(185,318),(182,310),(185,200)], [(135,365),(170,370),(250,390),(330,395),(428,385),(425,480),(425,618),(400,612),(360,622),(330,638),(300,665),(260,665),(225,635),(180,632),(135,612),(122,600),(124,520),(130,420)]]),
  4: (0, 860, 3, [[(270,270),(430,245),(465,300),(490,360),(508,440),(518,540),(522,650),(495,655),(480,640),(430,632),(385,655),(370,625),(335,628),(330,540),(322,440),(305,350)], [(805,575),(890,570),(920,610),(935,650),(940,690),(900,700),(880,685),(835,705),(832,650),(822,600)]]),
  5: (690, 900, 2, [[(163,128),(340,118),(332,180),(326,300),(322,482),(295,508),(270,518),(235,498),(200,488),(185,466),(150,463),(117,480),(122,400),(130,300),(143,180)]]),
  6: (626, 1520, 2, [[(160,125),(345,120),(352,170),(355,240),(350,350),(356,485),(310,498),(270,503),(240,493),(215,498),(190,478),(165,460),(120,468),(125,400),(135,280),(145,180)]]),
}
if 'hammock' not in sys.argv[1:]:
    for w, (X, Y, z, polys) in FALLS.items():
        for n, p in enumerate(polys):
            xs, ys = [a / z + X for a, _ in p], [b / z + Y for _, b in p]; x, y = int(min(xs)), int(min(ys)); a, b = int(max(xs)) + 1 - x, int(max(ys)) + 1 - y
            m = outline(a, b, [[(u - x, v - y) for u, v in zip(xs, ys)]], 2).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.4))
            fade = np.clip(np.arange(b * 2) / (b * .16 * 2), 0, 1)[:, None]; A = (np.asarray(m) * fade).astype(np.uint8)      # the lines begin softly at the crest
            Image.merge('RGBA', [Image.new('L', m.size, 255)] * 3 + [Image.fromarray(A)]).save(root / f'img/map{w}-fall{n}.webp', quality=60, alpha_quality=70, method=6); print(w, n, [x, y, a, b])
if 'hammock' in sys.argv[1:]:
    X, Y, z, k = 640, 340, 5, 1280 / 960; f = root / 'img/map5-0.webp'; assert len(sys.argv) > 2, 'map_parts.py hammock PICTURE: the painted map with the hammock still in it (git history has it); the one in img/ was already cut'; art = Image.open(sys.argv[2]).convert('RGB')
    P = [(118,398),(128,430),(148,520),(163,595),(166,640),(182,692),(212,752),(248,808),(298,864),(368,920),(448,970),(530,1004),(620,1018),(720,1022),(820,1013),(900,989),(980,949),(1062,894),(1134,832),(1184,772),(1219,716),(1236,682),(1250,650),(1275,608),(1296,560),(1314,508),(1322,480),(1298,462),(1270,492),(1236,526),(1178,566),(1128,588),(1050,614),(950,628),(850,632),(750,628),(650,616),(540,591),(430,551),(326,511),(292,492),(240,450),(192,410),(152,388)]
    H = [(172,444),(286,566),(256,588),(224,594),(207,560),(186,500)]
    m = Image.new('L', art.size); box = (int(X * k), int(Y * k)); o = outline(320, 210, [[(a / z, b / z) for a, b in P]], k, [[(a / z, b / z) for a, b in H]]); m.paste(o, box)
    bb = m.getbbox(); cut = art.convert('RGBA'); cut.putalpha(m); cut = cut.crop(bb); cut.save(root / 'img/map5-hammock.webp', quality=90, method=6)
    print('hammock', [round(v / k, 1) for v in (bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1])])
    hole = cv2.dilate((np.asarray(m) > 8).astype(np.uint8) * 255, np.ones((5, 5), np.uint8)); x0, y0, x1, y1 = bb[0] - 60, bb[1] - 60, min(1280, bb[2] + 60), bb[3] + 60
    a = np.asarray(art)[:, :, ::-1].copy(); yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]] / k; deep = (hole > 0) & (yy > 462) & (yy < 543.5) & (xx > 668) & (xx < 890)      # the dark bushes go on behind it, down to the line of the ground
    t = np.clip((yy - 462) / 80, 0, 1)[..., None]; a[deep] = (np.array([122, 66, 14]) * (1 - t) + np.array([98, 46, 9]) * t)[deep]; a[deep & (yy > 541.5)] = (66, 26, 8); hole[deep] = 0
    a[y0:y1, x0:x1] = cv2.inpaint(a[y0:y1, x0:x1].copy(), hole[y0:y1, x0:x1], 5, cv2.INPAINT_TELEA)
    Image.fromarray(a[:, :, ::-1]).save(f, quality=88, method=6)

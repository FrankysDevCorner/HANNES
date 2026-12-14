"""Median wall, main-thread task and timer latency in ms, excluding warm-up pairs."""
import sys,json,statistics
for path in sys.argv[1:]:
    rows=list(map(json.loads,open(path)))
    print(path)
    for n in (256,512,1024):
        for kind in ('plain','script'):
            for r in (0,1):
                group=[d for d in rows if d.get('case')==kind and d['n']==n and d['i']>0 and d['repeat']==r]
                assert len(group)==5
                print(n,kind,r,*[round(statistics.median(d[key] for d in group),2) for key in ('ms','main_ms','lag')])

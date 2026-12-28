"""Turns weekly timetables of faculties (xls / xlsx) into timetable.js.

usage: python tools/read-timetables.py <folder> <list.txt> > timetable.js     (needs openpyxl and xlrd)
list.txt has one tab-separated line per file: <file> <department name> <guz | bahar> <academic year> <official address> [faculty]
faculty = the id of the faculty in model.js (huk, iib, ...), left out for engineering. A faculty without a file keeps its made-up timetables.
Saturday lectures of the evening programmes are read but not written: there are only a few of them.
"""
import json, os, re, sys

DAYS = [('paz', 'mon'), ('sal', 'tue'), ('çar', 'wed'), ('per', 'thu'), ('cum', 'fri')]
low = lambda s: s.replace('İ', 'i').replace('I', 'ı').lower()

def grids(path):
    if path.endswith('.xls'):
        import xlrd
        wb = xlrd.open_workbook(path, formatting_info=True)
        for sh in wb.sheets():
            if sh.visibility: continue
            g = [[str(sh.cell_value(r, c)).strip() for c in range(sh.ncols)] for r in range(sh.nrows)]
            fill(g, [(a, b, c, d) for a, b, c, d in sh.merged_cells]); yield sh.name, g
    else:
        import openpyxl
        for sh in openpyxl.load_workbook(path, data_only=True).worksheets:
            if sh.sheet_state != 'visible': continue
            g = [['' if v is None else str(v).strip() for v in r] for r in sh.iter_rows(values_only=True)]
            fill(g, [(m.min_row - 1, m.max_row, m.min_col - 1, m.max_col) for m in sh.merged_cells.ranges]); yield sh.title, g

def fill(g, merged):
    for r0, r1, c0, c1 in merged:
        if r0 >= len(g) or c0 >= len(g[r0]): continue
        v = g[r0][c0]
        for r in range(r0, min(r1, len(g))):
            for c in range(c0, min(c1, len(g[r]))): g[r][c] = v

def day_of(s):
    s = re.sub(r'\s', '', low(s))
    if s.startswith(('cumartesi', 'sat')): return 6                 # must come first: Cumartesi also starts with Cuma
    if s.startswith(('pazar', 'sun')) and not s.startswith('pazartesi'): return 7
    return next((i + 1 for i, k in enumerate(DAYS) if s.startswith(k)), None)

def year_of(s):
    s = low(re.sub(r'\s+', ' ', s))
    m = re.search(r'(\d|ıv|ııı|ıı|ı)\s*\.?\s*(sınıf|sinif|yarıyıl|yıl)', s) or re.search(r'(\d)(st|nd|rd|th) (year|grade)', s)
    if not m: return None
    return {'ı': 1, 'ıı': 2, 'ııı': 3, 'ıv': 4}.get(m[1]) or int(m[1])

def hours_of(s):
    m = re.findall(r'(\d{1,2})\s*[.:]\s*(\d{2})', s)
    if not m: m = [(a, '0') for a in re.findall(r'\d{1,2}', s)[:2]]
    if not m: return None
    h = int(m[0][0]); return h if 7 <= h <= 22 else None

name_of = lambda t: re.sub(r'\W', '', low(t).replace('online', '').replace('onlıne', ''))[:10]

def read(path):
    """{(sheet, programme, year): {day: {hour: 'yuz' | 'online'}}}.
    A sheet can hold two tables side by side (day and evening education), each with its own day and hour columns."""
    out = {}
    for name, g in grids(path):
        isHour = lambda c: re.fullmatch(r'(ders )?(saat\w*|hour)', low(c).strip()) is not None
        head = next((i for i, r in enumerate(g[:12]) if any(year_of(c) for c in r) and any(isHour(c) for c in r)), None)
        if head is None: continue
        H = g[head]; W = len(H); hcs = [i for i, c in enumerate(H) if isHour(c)]
        for n, hc in enumerate(hcs):
            stop = hcs[n + 1] - 1 if n + 1 < len(hcs) else W
            years = [(i, year_of(H[i])) for i in range(hc + 1, stop) if year_of(H[i])]
            hrs = [h for h in (hours_of(r[hc]) for r in g[head + 1:]) if h]
            if not years or not hrs: continue
            prog = 'evening' if hrs[0] >= 16 else 'english' if re.search('ingilizce|english', low(name).replace('ı', 'i')) else 'day'
            day = None
            for r in g[head + 1:]:
                day = day_of(r[hc - 1]) or day
                h = hours_of(r[hc])
                if not day or h is None: continue
                for i, y in years:
                    t = r[i]
                    if len(t) < 3 or year_of(t) or day_of(t) and len(t) < 12: continue
                    room = r[i + 1] if i + 1 < stop and re.search('dersh|dersl|class|sal', low(H[i + 1])) else ''
                    online = re.search(r'online|çevrimiçi|çevirimiçi|uzaktan|\bue\b', low(room + ' ' + t).replace('ı', 'i')) is not None
                    real = re.search(r'\b(d|e|l|trse?|lab)\W?\d|lab|amfi|atöl|salon', low(room + ' ' + t)) is not None   # one cell can hold an online and a classroom lesson
                    if online and not real and sum(1 for q in g[head + 1:] if name_of(q[i]) == name_of(t)) > 4: continue   # all groups of the faculty listed: a student takes only one
                    key = out.setdefault((name.strip(), prog, y), {}).setdefault(day, {})
                    if key.get(h) != 'yuz': key[h] = 'online' if online and not real else 'yuz'
    return out

def blocks(hours, kind):
    hs, out = sorted(h for h, k in hours.items() if k == kind), []
    for h in hs:
        if out and out[-1][1] == h: out[-1][1] = h + 1
        else: out.append([h, h + 1])
    return out

if __name__ == '__main__':
    folder, listing = sys.argv[1:3]; data, src = [], []
    for ln in open(listing, encoding='utf8'):
        f, dept, term, donem, url, *fac = ln.rstrip('\n').split('\t'); who = dict(fac=fac[0]) if fac and fac[0] not in ('', 'muh') else {}; src.append(dict(dept=dept, term=term, donem=donem, url=url, **who))
        t = read(os.path.join(folder, f))
        for (sheet, prog, y), days in sorted(t.items()):
            data.append(dict(**who, dept=dept, prog=prog, year=y, term=term, donem=donem, week=[blocks(days.get(d, {}), 'yuz') for d in range(1, 6)], online=[blocks(days.get(d, {}), 'online') for d in range(1, 6)]))
    print('// Generated by tools/read-timetables.py from the published weekly timetables.')
    print('globalThis.TIMETABLE = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('},{"', '},\n{"') + ';')
    print('globalThis.TIMETABLE_SOURCES = ' + json.dumps(src, ensure_ascii=False, indent=0) + ';')

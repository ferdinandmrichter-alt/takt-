"""Baut data/schulen/<BL>.json aus dem jedeschule-CSV (https://jedeschule.codefor.de/csv-data/latest.csv).
Aufruf: python3 -I schulen.py <latest.csv> <zielordner>"""
import csv, json, sys, re, os, datetime, unicodedata
csv.field_size_limit(10**9)
src, ziel = sys.argv[1], sys.argv[2]
rows = list(csv.DictReader(open(src, encoding='utf-8', newline='')))
# 1) nur der letzte Abruf je Bundesland (7 Tage vor dem neuesten Zeitstempel), ältere Einträge sind geschlossene Schulen oder alte Kennungen
mx = {}
for r in rows:
    t = r['update_timestamp'][:19]
    if t and t > mx.get(r['state'], ''): mx[r['state']] = t
def frisch(r):
    t = r['update_timestamp'][:19]
    if not t: return False
    d = datetime.datetime.fromisoformat(mx[r['state']]) - datetime.datetime.fromisoformat(t)
    return d.days < 7
# 2) keine Behörden, Hochschulen, geschlossenen Schulen
RAUS = re.compile(r'schulamt|studienseminar|(?<!volks)hochschule|kein schulbetrieb|aufhebung zum|aufgelöst|landesinstitut|schulverwaltung|seminar für ausbildung|seminar für (das )?lehramt|zentrum für schulpraktische|schulkindergarten|kindergarten|kindertages', re.I)
def form(typ, name):
    t = (typ + ' | ' + name).lower()
    n = name.lower()
    if re.search(r'\bföz\b|förder|sonderpäd|sfz|schule für (blinde|gehörlose|kranke|körper|geistig)|förderzentr|schule mit dem förderschwerpunkt|spezialschule|lernhilfe|förderschwerpunkt', t): return 5
    if re.search(r'beruf|bbs|berufskolleg|fachschule|fachakadem|fachober|berufsober|berufsfach|oberstufenzentrum|osz|gesundheitswesen|pflege|kolleg\b|wirtschaftsschule|handelsschule|vocational|bbz|technikerschule|fachschul|landwirtschaftsschule|meisterschule|abendgymn|abendreal|kolleg|kaufmännische schule|gewerbliche schule|hauswirtschaftliche schule|physiotherap|ergotherap|logopäd|krankenpflege|rettungsdienst|massage|kosmetik|altenpflege|sozialpädagog|erzieher', t):
        if not re.search(r'grundschule|gymnasium(?!.*berufl)', n) or re.search(r'berufl|wirtschaftsgymn|technisches gymn', t): return 6
    if re.search(r'gesamtschule|gemeinschaftsschule|stadtteilschule|sekundarschule|oberschule|regelschule|realschule plus|regionale schule|mittelstufenschule|werkrealschule|integrierte|kooperative|schulzentrum|verbundene|oberschule|lowersecondaryeduction.*gemein|erweiterte realschule', t):
        if not re.search(r'^grundschule', n): return 4
    if re.search(r'gymnasi|uppersecondary', t): return 3
    if re.search(r'realschul', t): return 2
    if re.search(r'mittelschul|hauptschul|werkreal', t) and not re.search(r'grundschul', n): return 1
    if re.search(r'grundschul|primary|grund- u|grund- und', t):
        if re.search(r'mittelschule|hauptschule', n) and not re.search(r'grundschule', n): return 1
        return 0
    if re.search(r'mittelschul|hauptschul', t): return 1
    return 7
KZ = {'BW':'Baden-Württemberg','BY':'Bayern','BE':'Berlin','BB':'Brandenburg','HB':'Bremen','HH':'Hamburg','HE':'Hessen','MV':'Mecklenburg-Vorpommern','NI':'Niedersachsen','NW':'Nordrhein-Westfalen','RP':'Rheinland-Pfalz','SL':'Saarland','SN':'Sachsen','ST':'Sachsen-Anhalt','SH':'Schleswig-Holstein','TH':'Thüringen'}
def sauber(v): return re.sub(r'\s+', ' ', (v or '').replace(' ', ' ')).strip()
def norm(v): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', v.lower()))
aus = {k: {} for k in KZ}; stat = {'gesamt': len(rows), 'alt': 0, 'raus': 0, 'doppelt': 0}
for r in rows:
    st = r['state']
    if st not in KZ: continue
    if not frisch(r): stat['alt'] += 1; continue
    name = sauber(r['name']); 
    if not name or RAUS.search(name): stat['raus'] += 1; continue
    plz = sauber(r['zip']); plz = plz if re.fullmatch(r'\d{5}', plz) else (plz.zfill(5) if re.fullmatch(r'\d{4}', plz) else '')
    ort = sauber(r['city'])
    f = form(sauber(r['school_type']), name)
    k = norm(name) + plz
    if k in aus[st]: stat['doppelt'] += 1; continue
    aus[st][k] = [name, plz, ort, f]
os.makedirs(ziel, exist_ok=True)
zahl = {}; formen = [0]*8
for st, d in aus.items():
    l = sorted(d.values(), key=lambda x: (x[2].lower(), x[0].lower()))
    for x in l: formen[x[3]] += 1
    zahl[st] = len(l)
    json.dump(l, open(os.path.join(ziel, st + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
stand = max(mx.values())[:10]
json.dump({'stand': stand, 'anzahl': zahl, 'summe': sum(zahl.values()), 'quelle': 'https://jedeschule.codefor.de/csv-data/'}, open(os.path.join(ziel, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps({'stat': stat, 'zahl': zahl, 'summe': sum(zahl.values()), 'formen': formen, 'stand': stand}, ensure_ascii=False))

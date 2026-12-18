"""Fetch a small selection of actual performances from Versilian VSCO 2 CE (CC0)."""
import concurrent.futures, hashlib, json, re, subprocess
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'out/music-work'
CACHE.mkdir(parents=True, exist_ok=True)
REV = '440300901dfe9275fd84e0b7763af1f8443ae62e'
REPO = 'sgossner/VSCO-2-CE'

# directory, octave of middle C in filenames, dynamic layer, range, stage position
parts = {
    'cl': ('Woodwinds/Clarinet/stac',3,2,52,86,-.12),
    'reed': ('Woodwinds/Clarinet/susLong',3,2,55,86,-.12),
    'fl': ('Woodwinds/Flute/susvib',3,1,65,92,.25),
    'ob': ('Woodwinds/Oboe/Vib',3,1,60,80,.08),
    'bn': ('Woodwinds/Bassoon/stac',3,2,38,64,.22),
    'db': ('Strings/Solo Contrabass/Pizz',3,1,28,49,.03),
    'vc': ('Strings/Cello Section/pizzT',3,2,40,68,.31),
    'pz': ('Strings/Violin Section/Pizz',3,2,57,84,-.38),
    'sp': ('Strings/Violin Section/Spic',3,2,56,86,-.28),
    'bow': ('Strings/Violin Section/susVib',3,2,60,89,-.32),
    'va': ('Strings/Viola Section/susvib',3,2,49,73,.23),
    'cello': ('Strings/Cello Section/susvib',3,3,38,63,.34),
    'tr': ('Strings/Violin Section/Trem',3,2,60,80,-.26),
    'hn': ('Brass/F Horn/sus',3,3,44,65,-.19),
    'tp': ('Brass/Trumpet/stac',3,2,58,80,.29),
    'br': ('Brass/Trumpet/susvib',3,1,60,78,.29),
    'tb': ('Brass/Tenor Trombone/stac',3,2,42,62,-.27),
    'fall': ('Brass/OldTrombone/Fall',3,1,46,51,-.08),
    'tu': ('Brass/Tuba/stac',3,2,29,45,.1),
    'hp': ('Strings/Harp',4,1,48,90,-.39),
    'xy': ('Percussion/Xylo',4,1,60,88,.34),
    'gl': ('Percussion/Glock',4,1,72,96,.39),
    'pf': ('Keys/Upright Nr1',4,1,42,79,-.22),
}
drums = dict(kick='BDrumNewhit_v4_rr1',sn='Snare2-HitSN_v5_rr1',tap='Snare2-taps_v3_rr1',
             tamb='Tamb1-Hit_v1_rr2',tri='Triangle3-Hit_v2_rr1',ride='susCymb1-hitstick_mp_rr1',
             crash='cymbal-crash1_mp_rr1',splash='susCymb1-hit_pp_rr1',wood='Claves1_Hit_v1_rr1',
             shake='maraca1',shake2='maraca4')

def download(url, path, sha=None):
    def valid(file):
        if not sha: return True
        content=file.read_bytes()
        return hashlib.sha1(f'blob {len(content)}\0'.encode()+content).hexdigest()==sha
    if path.exists() and valid(path): return
    temp=path.with_suffix('.part')
    subprocess.run(['curl','-fsSL','--retry','3','-o',temp,url],check=True)
    if not valid(temp):
        raise ValueError(f'Unexpected sample contents: {path.name}')
    temp.replace(path)

def select():
    tree=CACHE/'tree.json'
    download(f'https://api.github.com/repos/{REPO}/git/trees/{REV}?recursive=1',tree)
    j=json.loads(tree.read_text())
    if j['sha']!=REV or j.get('truncated'):
        raise ValueError('Expected a complete VSCO tree at the pinned revision')
    seen=set()
    for entry in j['tree']:
        path=Path(entry['path'])
        if path.suffix!='.wav': continue
        for name,(directory,octave,layer,lo,hi,pan) in parts.items():
            if str(path.parent)!=directory: continue
            if name=='pf' and '_mf_' not in path.name: continue
            if name=='fall' and path.stem.endswith('_2'):continue
            n,sharp,o=re.search(r'_([A-G])(#?)(\d)(?:_|$)',path.stem).groups()
            midi=60+(int(o)-octave)*12+'C D EF G A B'.index(n)+bool(sharp)
            if not lo-2<=midi<=hi+2:continue
            v=re.search(r'_v(\d)',path.name)
            if v and int(v[1])!=layer:continue
            if 'rr2' in path.name.lower() and name not in ('cl','pz','vc','sp','bn','db'):continue
            if re.search('rr[3-9]',path.name.lower()):continue
            yield name,midi,entry
        for name,prefix in drums.items():
            # A second copy of the triangle in Percussion/temp has the same
            # blob and cache filename. Only one worker should write it.
            key=(name,entry['sha'])
            if path.stem.startswith(prefix) and key not in seen:
                seen.add(key)
                yield name,60,entry

def fetch(item):
    name,midi,entry=item
    file=CACHE/f'{name}-{midi}-{entry["sha"][:8]}.wav'
    download(f'https://raw.githubusercontent.com/{REPO}/{REV}/{quote(entry["path"])}',file,entry['sha'])

if __name__=='__main__':
    items=list(select())
    print(len(items),sum(e['size'] for _,_,e in items)/1e6,'MB',flush=True)
    with concurrent.futures.ThreadPoolExecutor(10) as pool:
        list(pool.map(fetch,items))

# Downloads CC0 Poly Haven sources (models as glTF 2k, textures 2k, HDRI 4k) into production/sources.
import json, os, urllib.request, sys
opener=urllib.request.build_opener(); opener.addheaders=[('User-Agent','thozha-asset-fetch/1.0')]; urllib.request.install_opener(opener)
OUT = os.path.join(os.path.dirname(__file__), '..', 'sources')
MODELS = ['namaqualand_boulder_02','namaqualand_boulder_03','namaqualand_boulder_04','namaqualand_boulder_05','namaqualand_boulder_06','namaqualand_rocks_01','namaqualand_cliff_02']
TEX = ['dry_ground_rocks']
HDRI = 'kiara_9_dusk'
def get(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True)
    urllib.request.urlretrieve(u, p)
def files(a): return json.load(urllib.request.urlopen(f'https://api.polyhaven.com/files/{a}'))
for m in MODELS:
    g = files(m)['gltf']['2k']['gltf']
    d = os.path.join(OUT, m)
    get(g['url'], os.path.join(d, m + '.gltf'))
    for rel, inc in g['include'].items(): get(inc['url'], os.path.join(d, rel))
    print('model', m)
for t in TEX:
    f = files(t)
    for k in ['Diffuse','nor_gl','Rough','Displacement']:
        e = f[k]['2k']['jpg'] if 'jpg' in f[k]['2k'] else f[k]['2k']['png']
        get(e['url'], os.path.join(OUT, t, f'{t}_{k}.' + e['url'].split('.')[-1]))
    print('tex', t)
h = files(HDRI)['hdri']['4k']['hdr']; get(h['url'], os.path.join(OUT, HDRI + '_4k.hdr'))
h = files(HDRI)['hdri']['1k']['hdr']; get(h['url'], os.path.join(OUT, HDRI + '_1k.hdr'))
print('hdri ok')

"""What the board surfaces are made from: Poly Haven textures, fetched once into scratch/."""
import json
import os
import urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH = os.path.join(HERE, 'scratch')
TEXTURES = os.path.join(SCRATCH, 'textures')


def texture(asset, kind, resolution='2k'):
    os.makedirs(TEXTURES, exist_ok=True)
    path = os.path.join(TEXTURES, f'{asset}_{kind}_{resolution}.jpg')
    if os.path.exists(path):
        return path
    request = urllib.request.Request(f'https://api.polyhaven.com/files/{asset}', headers={'User-Agent': 'baziche-build'})
    files = json.loads(urllib.request.urlopen(request).read())
    url = files[kind][resolution]['jpg']['url']
    download = urllib.request.Request(url, headers={'User-Agent': 'baziche-build'})
    with urllib.request.urlopen(download) as response, open(path, 'wb') as target:
        target.write(response.read())
    return path

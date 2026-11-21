"""Test-only overlay. Standard APK and browser packaging never select it."""
import base64
from pathlib import Path

def sculpt_assets(root):
    folder = root/'variants/sculpt'
    images, files = [], {}
    for actor in ('hero','kika'):
        for layer in ('color','rough','poses'):
            name = f'{actor}-{layer}'
            path = folder/'assets'/f'{name}.webp'
            if layer=='poses':
                src=f'sculpt/{path.name}';files[src]=path.read_bytes()
            else:
                # WebGL texture uploads require an origin-clean image even in
                # the local file:// Android WebView. Never enable universal access.
                src='data:image/webp;base64,'+base64.b64encode(path.read_bytes()).decode()
            images.append(f'<img hidden id="{name}" src="{src}">')
    tags=[]
    for path in [folder/'renderer.js',folder/'assets/hero-lod.js',folder/'assets/kika-lod.js',folder/'poses.js',folder/'play.js']:
        url='sculpt/'+path.name;files[url]=path.read_bytes();tags.append(f'<script src="{url}"></script>')
    html=(root/'web/index.html').read_text();assert html.count('</body>')==1
    files['index.html']=html.replace('</body>',''.join(images+tags)+'</body>').encode()
    return files

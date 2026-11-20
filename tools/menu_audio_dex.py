"""Rebuild the local-only WebView dex with title music autoplay enabled.
Usage: JAVA=/path/to/java python3 tools/menu_audio_dex.py /path/to/apktool_2.4.1.jar
The resulting small dex is checked in so routine packaging needs only Python.
"""
import os, subprocess, sys, tempfile
from pathlib import Path
from zipfile import ZipFile
root=Path(__file__).resolve().parents[1]; cmd=[os.getenv('JAVA','java'),'-jar',str(Path(sys.argv[1]).resolve())]
with tempfile.TemporaryDirectory() as d:
    decoded=Path(d)/'decoded';subprocess.run([*cmd,'d','-r','-o',str(decoded),str(root/'Pop-Panic.apk')],check=True)
    p=decoded/'smali/com/poppanic/arcade/MainActivity.smali';text=p.read_text(); anchor='invoke-virtual {p1, v3}, Landroid/webkit/WebSettings;->setAllowFileAccess(Z)V'
    assert text.count(anchor)==1 and 'const/4 v3, 0x0' in text[text.index('->setOverScrollMode'):text.index(anchor)]
    # v3=false. Keep the file/content/network access restrictions untouched.
    p.write_text(text.replace(anchor,'invoke-virtual {p1, v3}, Landroid/webkit/WebSettings;->setMediaPlaybackRequiresUserGesture(Z)V\n\n    '+anchor));apk=Path(d)/'shell.apk'
    subprocess.run([*cmd,'b',str(decoded),'-o',str(apk)],check=True)
    out=root/'android/menu-audio.dex';out.parent.mkdir(exist_ok=True);out.write_bytes(ZipFile(apk).read('classes.dex'))

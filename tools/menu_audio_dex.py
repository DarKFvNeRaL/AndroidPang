"""Rebuild the local-only WebView dex with menu autoplay and confirmed quit enabled.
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
    # Hardware Back cancels an open confirmation, like its Cancel button.
    target='if(h&&h.open)';assert text.count(target)==1
    text=text.replace(target,"var q=document.querySelector('#quit-modal[open],#return-modal[open]');if(q&&q.open){q.close();return true} ".replace("'", "\\'")+target)
    # Back pauses countdown and clear, too; never toggle immersive mode off.
    old=r"if(c&&c.classList.contains(\'maximized\')){c.classList.remove(\'maximized\');return true} if(f&&f.dataset.mode===\'playing\')"
    assert text.count(old)==1
    text=text.replace(old,r"if(f&&[\'playing\',\'countdown\',\'clear\'].includes(f.dataset.mode))")
    resume='invoke-super {p0}, Landroid/app/Activity;->onResume()V'
    assert text.count(resume)==1
    text=text.replace(resume,resume+'\n    invoke-direct {p0}, Lcom/poppanic/arcade/MainActivity;->immersive()V\n    invoke-direct {p0}, Lcom/poppanic/arcade/MainActivity;->preferHarborRefresh()V')
    # Visible WebView keeps the display awake (Android automatically releases
    # this when the window is hidden). No system wake-lock permission needed.
    attach='invoke-virtual {p0, p1}, Lcom/poppanic/arcade/MainActivity;->setContentView(Landroid/view/View;)V'
    assert text.count(attach)==1 and 'onDestroy()V' not in text
    text=text.replace(attach,'const/4 v0, 0x1\n    invoke-virtual {p1, v0}, Landroid/view/View;->setKeepScreenOn(Z)V\n    '+attach)
    # Android 15+ also collects per-view frame-rate votes from the view tree.
    text=text.replace(attach,attach+"\n    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I\n    const/16 v1, 0x23\n    if-lt v0, v1, :harbor_rate_done\n    const/high16 v0, 0x42f00000\n    invoke-virtual {p1, v0}, Landroid/view/View;->setRequestedFrameRate(F)V\n    :harbor_rate_done")
    text+='\n'+(root/'android/destroy-webview.smali.inc').read_text()+'\n'+(root/'android/harbor-refresh.smali.inc').read_text()
    client=p.with_name('MainActivity$1.smali');shell=client.read_text();start=shell.index('.method public shouldOverrideUrlLoading');end=shell.index('.end method',start)+len('.end method');client.write_text(shell[:start]+(root/'android/quit-navigation.smali.inc').read_text()+shell[end:]);
    p.write_text(text.replace(anchor,'invoke-virtual {p1, v3}, Landroid/webkit/WebSettings;->setMediaPlaybackRequiresUserGesture(Z)V\n\n    '+anchor));apk=Path(d)/'shell.apk'
    subprocess.run([*cmd,'b',str(decoded),'-o',str(apk)],check=True)
    out=root/'android/menu-audio.dex';out.parent.mkdir(exist_ok=True);out.write_bytes(ZipFile(apk).read('classes.dex'))

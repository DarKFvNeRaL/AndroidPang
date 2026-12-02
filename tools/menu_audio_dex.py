"""Rebuild the local-only WebView dex with menu autoplay and confirmed quit enabled.
Usage: JAVA=/path/to/java python3 tools/menu_audio_dex.py /path/to/apktool_2.4.1.jar
The resulting small dex is checked in so routine packaging needs only Python.
The temporary unpatched input is reconstructed from v1 and the source dex; no
old distributable APK is needed or modified.
"""
import os, subprocess, sys, tempfile
from pathlib import Path
from zipfile import ZipFile
from native_shell import write_native_source_shell
root=Path(__file__).resolve().parents[1]; cmd=[os.getenv('JAVA','java'),'-jar',str(Path(sys.argv[1]).resolve())]
with tempfile.TemporaryDirectory() as d:
    source=Path(d)/'source-shell.apk';write_native_source_shell(source)
    decoded=Path(d)/'decoded';subprocess.run([*cmd,'d','-r','-o',str(decoded),str(source)],check=True)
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
    text=text.replace(resume,resume+'\n    invoke-direct {p0}, Lcom/poppanic/arcade/MainActivity;->immersive()V')
    # Visible WebView keeps the display awake (Android automatically releases
    # this when the window is hidden). No system wake-lock permission needed.
    attach='invoke-virtual {p0, p1}, Lcom/poppanic/arcade/MainActivity;->setContentView(Landroid/view/View;)V'
    assert text.count(attach)==1 and 'onDestroy()V' not in text
    text=text.replace(attach,'const/4 v0, 0x1\n    invoke-virtual {p1, v0}, Landroid/view/View;->setKeepScreenOn(Z)V\n    '+attach)
    text+='\n'+(root/'android/destroy-webview.smali.inc').read_text()
    # Catch provider startup/configuration errors after Activity.onCreate. Keep
    # recovery independent of HTML, JavaScript, networking and refresh APIs.
    text=text.replace('.source "MainActivity.java"','.source "MainActivity.java"\n.implements Landroid/view/View$OnClickListener;')
    begin='new-instance p1, Landroid/webkit/WebView;'; end='invoke-virtual {p1, v0}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V'
    assert text.count(begin)==text.count(end)==1
    text=text.replace(begin,'invoke-direct {p0}, Lcom/poppanic/arcade/MainActivity;->reportPreviousExit()Z\n    move-result v4\n    if-eqz v4, :launch_start\n    return-void\n    :launch_start\n    '+begin).replace(end,end+"""
    :launch_end
    .catch Ljava/lang/RuntimeException; {:launch_start .. :launch_end} :launch_failed
    .catch Ljava/lang/LinkageError; {:launch_start .. :launch_end} :launch_failed
    return-void
    :launch_failed
    move-exception v0
    const-string v1, "PopAttack"
    const-string v2, "WebView startup failed"
    invoke-static {v1, v2, v0}, Landroid/util/Log;->e(Ljava/lang/String;Ljava/lang/String;Ljava/lang/Throwable;)I
    invoke-virtual {v0}, Ljava/lang/Throwable;->toString()Ljava/lang/String;
    move-result-object v1
    invoke-virtual {p0, v1}, Lcom/poppanic/arcade/MainActivity;->showLaunchFailure(Ljava/lang/String;)V
""")
    local_url='const-string v0, "file:///android_asset/index.html"'
    assert text.count(local_url)==1
    text=text.replace(local_url,local_url+"""
    invoke-virtual {p0}, Landroid/app/Activity;->getIntent()Landroid/content/Intent;
    move-result-object v1
    const-string v2, "pop-recovery"
    const/4 v3, 0x0
    invoke-virtual {v1, v2, v3}, Landroid/content/Intent;->getBooleanExtra(Ljava/lang/String;Z)Z
    move-result v3
    if-eqz v3, :load_game
    invoke-virtual {v1, v2}, Landroid/content/Intent;->removeExtra(Ljava/lang/String;)V
    const-string v0, "file:///android_asset/index.html#recovery"
    :load_game""")
    back=text.index('.method public onBackPressed()V'); i=text.index('new-instance v1,',back)
    text=text[:i]+"if-nez v0, :web_back\n    invoke-virtual {p0}, Landroid/app/Activity;->finish()V\n    return-void\n    :web_back\n    "+text[i:]
    text+='\n'+(root/'android/launch-recovery.smali.inc').read_text()
    text+='\n'+(root/'android/previous-exit.smali.inc').read_text()
    client=p.with_name('MainActivity$1.smali');shell=client.read_text();start=shell.index('.method public shouldOverrideUrlLoading');end=shell.index('.end method',start)+len('.end method');client.write_text(shell[:start]+(root/'android/quit-navigation.smali.inc').read_text()+shell[end:]+'\n'+(root/'android/renderer-loss.smali.inc').read_text());
    p.write_text(text.replace(anchor,'invoke-virtual {p1, v3}, Landroid/webkit/WebSettings;->setMediaPlaybackRequiresUserGesture(Z)V\n\n    '+anchor));apk=Path(d)/'shell.apk'
    subprocess.run([*cmd,'b',str(decoded),'-o',str(apk)],check=True)
    out=root/'android/menu-audio.dex';out.parent.mkdir(exist_ok=True);out.write_bytes(ZipFile(apk).read('classes.dex'))

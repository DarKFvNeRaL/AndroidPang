# All navigation stays blocked. Only the local game's top-level quit request
# finishes the Activity; no JavascriptInterface or general-purpose URL bridge.
.method public shouldOverrideUrlLoading(Landroid/webkit/WebView;Landroid/webkit/WebResourceRequest;)Z
    .locals 2
    invoke-interface {p2}, Landroid/webkit/WebResourceRequest;->isForMainFrame()Z
    move-result v0
    if-eqz v0, :blocked
    invoke-virtual {p1}, Landroid/webkit/WebView;->getUrl()Ljava/lang/String;
    move-result-object v0
    const-string v1, "file:///android_asset/index.html"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v0
    if-nez v0, :trusted
    invoke-virtual {p1}, Landroid/webkit/WebView;->getUrl()Ljava/lang/String;
    move-result-object v0
    const-string v1, "file:///android_asset/index.html#recovery"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v0
    if-eqz v0, :blocked
    :trusted
    invoke-interface {p2}, Landroid/webkit/WebResourceRequest;->getUrl()Landroid/net/Uri;
    move-result-object v0
    invoke-virtual {v0}, Landroid/net/Uri;->toString()Ljava/lang/String;
    move-result-object v0
    const-string v1, "poppanic:quit"
    invoke-virtual {v1, v0}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v0
    if-eqz v0, :blocked
    iget-object v0, p0, Lcom/poppanic/arcade/MainActivity$1;->this$0:Lcom/poppanic/arcade/MainActivity;
    invoke-virtual {v0}, Landroid/app/Activity;->finishAndRemoveTask()V
    :blocked
    const/4 v0, 0x1
    return v0
.end method

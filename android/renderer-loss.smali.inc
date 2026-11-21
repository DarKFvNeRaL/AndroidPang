# API 26+: default handling of renderer termination kills the host Activity.
.method public onRenderProcessGone(Landroid/webkit/WebView;Landroid/webkit/RenderProcessGoneDetail;)Z
    .locals 2
    invoke-virtual {p2}, Landroid/webkit/RenderProcessGoneDetail;->didCrash()Z
    move-result v0
    if-eqz v0, :killed
    const-string v1, "Android WebView renderer crashed."
    goto :report
    :killed
    const-string v1, "Android stopped the WebView renderer (it did not report a crash)."
    :report
    iget-object v0, p0, Lcom/poppanic/arcade/MainActivity$1;->this$0:Lcom/poppanic/arcade/MainActivity;
    invoke-virtual {v0, v1}, Lcom/poppanic/arcade/MainActivity;->showLaunchFailure(Ljava/lang/String;)V
    const/4 v0, 0x1
    return v0
.end method

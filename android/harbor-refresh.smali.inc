# Prefer the least expensive refresh mode that can present 100 frames/s.
# A preference, not an override of power saver or the user's display settings.
.method private preferHarborRefresh()V
    .locals 8
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x15
    if-lt v0, v1, :done
    invoke-virtual {p0}, Landroid/app/Activity;->getWindowManager()Landroid/view/WindowManager;
    move-result-object v0
    invoke-interface {v0}, Landroid/view/WindowManager;->getDefaultDisplay()Landroid/view/Display;
    move-result-object v0
    invoke-virtual {v0}, Landroid/view/Display;->getSupportedRefreshRates()[F
    move-result-object v1
    const/4 v2, 0x0
    const/4 v3, 0x0
    const/high16 v4, 0x42c80000    # 100.0f
    array-length v5, v1
    :scan
    if-ge v2, v5, :apply
    aget v6, v1, v2
    cmpg-float v7, v3, v4
    if-ltz v7, :below
    cmpg-float v7, v6, v4
    if-ltz v7, :next
    cmpg-float v7, v6, v3
    if-gez v7, :next
    goto :pick
    :below
    cmpl-float v7, v6, v3
    if-lez v7, :next
    :pick
    move v3, v6
    :next
    add-int/lit8 v2, v2, 0x1
    goto :scan
    :apply
    if-eqz v3, :done
    invoke-virtual {p0}, Landroid/app/Activity;->getWindow()Landroid/view/Window;
    move-result-object v0
    invoke-virtual {v0}, Landroid/view/Window;->getAttributes()Landroid/view/WindowManager$LayoutParams;
    move-result-object v1
    iput v3, v1, Landroid/view/WindowManager$LayoutParams;->preferredRefreshRate:F
    invoke-virtual {v0, v1}, Landroid/view/Window;->setAttributes(Landroid/view/WindowManager$LayoutParams;)V
    :done
    return-void
.end method

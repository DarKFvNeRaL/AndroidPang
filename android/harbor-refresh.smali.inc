# Prefer the least expensive refresh mode that can present 120 frames/s.
# A preference, not an override of power saver or the user's display settings.
.method private preferHarborRefresh()V
    .locals 9
    sget v0, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v1, 0x15
    if-lt v0, v1, :done
    invoke-virtual {p0}, Landroid/app/Activity;->getWindowManager()Landroid/view/WindowManager;
    move-result-object v0
    invoke-interface {v0}, Landroid/view/WindowManager;->getDefaultDisplay()Landroid/view/Display;
    move-result-object v0
    move-object v8, v0
    invoke-virtual {v0}, Landroid/view/Display;->getSupportedRefreshRates()[F
    move-result-object v1
    const/4 v2, 0x0
    const/4 v3, 0x0
    const/high16 v4, 0x42f00000    # 120.0f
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
    sget v5, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v6, 0x17
    if-lt v5, v6, :setattrs
    invoke-direct {p0, v8, v1}, Lcom/poppanic/arcade/MainActivity;->preferHarborMode(Landroid/view/Display;Landroid/view/WindowManager$LayoutParams;)V
    :setattrs
    invoke-virtual {v0, v1}, Landroid/view/Window;->setAttributes(Landroid/view/WindowManager$LayoutParams;)V
    :done
    return-void
.end method

# Ask for a concrete mode at the current resolution (API 23+). A rate
# hint alone is ignored by some OEM game/display policies.
.method private preferHarborMode(Landroid/view/Display;Landroid/view/WindowManager$LayoutParams;)V
    .locals 12
    invoke-virtual {p1}, Landroid/view/Display;->getMode()Landroid/view/Display$Mode;
    move-result-object v0
    invoke-virtual {v0}, Landroid/view/Display$Mode;->getPhysicalWidth()I
    move-result v1
    invoke-virtual {v0}, Landroid/view/Display$Mode;->getPhysicalHeight()I
    move-result v2
    invoke-virtual {p1}, Landroid/view/Display;->getSupportedModes()[Landroid/view/Display$Mode;
    move-result-object v3
    array-length v4, v3
    const/4 v5, 0x0
    const/4 v6, 0x0
    const/high16 v7, 0x42f00000  # 120 Hz
    :loop
    if-ge v5, v4, :done
    aget-object v8, v3, v5
    invoke-virtual {v8}, Landroid/view/Display$Mode;->getPhysicalWidth()I
    move-result v9
    if-ne v1, v9, :next
    invoke-virtual {v8}, Landroid/view/Display$Mode;->getPhysicalHeight()I
    move-result v9
    if-ne v2, v9, :next
    invoke-virtual {v8}, Landroid/view/Display$Mode;->getRefreshRate()F
    move-result v9
    cmpg-float v10, v6, v7
    if-ltz v10, :below
    cmpg-float v10, v9, v7
    if-ltz v10, :next
    cmpg-float v10, v9, v6
    if-gez v10, :next
    goto :pick
    :below
    cmpl-float v10, v9, v6
    if-lez v10, :next
    :pick
    move v6, v9
    invoke-virtual {v8}, Landroid/view/Display$Mode;->getModeId()I
    move-result v10
    iput v10, p2, Landroid/view/WindowManager$LayoutParams;->preferredDisplayModeId:I
    iput v9, p2, Landroid/view/WindowManager$LayoutParams;->preferredRefreshRate:F
    :next
    add-int/lit8 v5, v5, 0x1
    goto :loop
    :done
    return-void
.end method

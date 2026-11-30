MODEL-BASED WALK SPRITE PACK

Source
- Rendered from the existing 24-frame walk clip in the supplied rigged GLB.
- No new character redraws or invented gait poses.
- 24 frames, 25 frames per second, approximately 0.96 seconds per cycle.

Atlas layout
- 6 columns x 4 rows.
- Row-major order, frame 01 at top-left and frame 24 at bottom-right.
- Each cell: 360 x 490 pixels.

Files
- walk_left_24f_sprite_sheet.png: transparent PNG atlas, facing left.
- walk_right_24f_sprite_sheet.png: transparent PNG atlas, mirrored to face right.
- walk_left_24f_green_atlas.png / walk_right_24f_green_atlas.png: chroma-green atlas versions.
- walk_left_24f_green_preview.gif / walk_right_24f_green_preview.gif: 25 fps green-background animation previews.
- walk_24f_left_right_individual_frames.zip: separate transparent PNG frames, split by direction.

Right-facing note
- The right-facing set is a horizontal mirror of the left-facing model render, not a separately captured right-facing animation. This is usually suitable for a side-scrolling sprite workflow; check the mirrored strap/bag direction against your art requirements.

Transparency note
- Background removal was performed against the render's static studio backdrop. Inspect the edges and small gaps before shipping in-game, especially dark clothing against dark scenes. The green atlas is included as an easier chroma-key fallback.

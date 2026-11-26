"""Key the inked title sculpt off its green backing for the transparent sign."""
from pathlib import Path
import numpy as np
from PIL import Image
root = Path(__file__).resolve().parents[1]
rgb = np.array(Image.open(root/'art/title-heroes/pop-attack-wordmark.png').convert('RGB'), dtype=float)
r,g,b = rgb.transpose(2,0,1)
spill = g-np.maximum(r,b)
alpha = np.clip(1-spill/215,0,1)
alpha[spill>150]=0
rgb[:,:,1] = np.minimum(g,np.maximum(r,b)+1)
im = Image.fromarray(np.dstack((rgb,alpha*255)).astype('uint8'))
im.crop(im.getchannel('A').getbbox()).save(root/'web/assets/pop-attack.webp',quality=95,method=6)

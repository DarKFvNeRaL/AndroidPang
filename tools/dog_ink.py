"""Apply the hero's purple-black contour to one resolved dog frame, never across cells."""
from PIL import Image
import numpy as np
from scipy.ndimage import distance_transform_edt

def outlined(tile):
    px=np.array(tile); alpha=px[:,:,3]/255.; inside=alpha>=.5
    dist=distance_transform_edt(~inside)-distance_transform_edt(inside)
    # 3 exterior pixels + a fine inner rim. Gameplay draw scale is ~0.155
    # world units per texel; the result matches the hero's ~0.6-unit contour.
    cover=np.clip(3.6-dist,0,1); rim=np.clip(2+dist,0,1)
    px[:,:,:3]=np.round(px[:,:,:3]*(1-rim[:,:,None])+np.array([36,32,55])*rim[:,:,None]);px[:,:,3]=np.maximum(alpha,cover)*255
    return Image.fromarray(px)

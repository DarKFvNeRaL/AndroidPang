"""Build the energy-character motion study (not a production asset build).

The drawings are generated adaptations of the supplied sheet.  This script
constructs jointed, rasterized test motion with a physically parameterized gait
and ladder contacts.  See the adjacent review notes before using the output.
Requires Python 3.10+, Pillow, numpy and opencv-python-headless.
"""
from __future__ import annotations
import math
import json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art/energy-character/source'
PACK = ROOT / 'art/energy-character/animation-pack'
SHEETS = PACK / 'sheets'
CELL_W, CELL_H = 384, 640
CX, GROUND = 192., 590.
FPS, FRAMES, COLS = 24, 24, 4


def key(name):
    rgb = np.asarray(Image.open(SRC / name).convert('RGB'), dtype=np.float32)
    bg = np.median(np.concatenate((rgb[:, :8], rgb[:, -8:]), axis=1), axis=1)[:, None, :]
    excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
    bg_excess = bg[:, :, 1] - np.maximum(bg[:, :, 0], bg[:, :, 2])
    a = np.clip((bg_excess - excess - 12) / np.maximum(bg_excess - 12, 1), 0, 1)
    # Keep the antialiased edge around the connected character, but discard
    # isolated, almost-transparent colour specks in the green backdrop.
    _, labels, stats, _ = cv2.connectedComponentsWithStats((a > .08).astype(np.uint8), 8)
    if len(stats) <= 1:
        raise ValueError(f'No character found in {name}')
    main = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    keep = cv2.dilate((labels == main).astype(np.uint8), np.ones((5, 5), np.uint8))
    a *= keep
    clean = np.clip((rgb - (1 - a[..., None]) * bg) / np.maximum(a[..., None], .03), 0, 255)
    edge = (a > 0) & (a < .98) & (excess > 0)
    clean[:, :, 1][edge] = np.minimum(clean[:, :, 1][edge],
                                      np.maximum(clean[:, :, 0][edge], clean[:, :, 2][edge]) + 8)
    # Premultiplied alpha prevents green or dark fringes during resampling.
    rgba = np.dstack((clean * a[..., None], a * 255)).round().astype(np.uint8)
    return rgba


def mask(img, polys=(), rects=()):
    h, w = img.shape[:2]
    out = Image.new('L', (w, h)); d = ImageDraw.Draw(out)
    for p in polys: d.polygon(p, fill=255)
    for r in rects: d.rectangle(r, fill=255)
    a = np.asarray(out, dtype=np.float32) / 255
    return (img.astype(np.float32) * a[..., None]).round().astype(np.uint8)


def screen(point, root, scale):
    return np.array([CX + (point[0]-root[0])*scale,
                     GROUND + (point[1]-root[1])*scale], dtype=float)


def over(dst, src):
    aa = src[:, :, 3:4].astype(np.float32) / 255
    return np.clip(src.astype(np.float32) + dst.astype(np.float32) * (1-aa), 0, 255).round().astype(np.uint8)


def to_image(src):
    a = src[:, :, 3:4].astype(np.float32)
    rgb = np.where(a > 0, src[:, :, :3].astype(np.float32) * 255 / np.maximum(a, 1), 0)
    return Image.fromarray(np.concatenate((np.clip(rgb, 0, 255).astype('uint8'), src[:, :, 3:4]), axis=2), 'RGBA')


def clean_small_specks(src):
    """Discard isolated cutout specks without masking a disconnected limb."""
    _, labels, stats, _ = cv2.connectedComponentsWithStats((src[:, :, 3] > 16).astype(np.uint8), 8)
    if len(stats) <= 1:
        raise ValueError('Empty character frame')
    main=1+np.argmax(stats[1:, cv2.CC_STAT_AREA])
    detached=[int(stats[i, cv2.CC_STAT_AREA]) for i in range(1,len(stats)) if i != main]
    if detached and max(detached) > 8:
        raise ValueError(f'Unexpected disconnected piece in character frame: {max(detached)} pixels')
    # Keep the anti-aliased edge immediately around the main silhouette.
    keep=cv2.dilate((labels == main).astype(np.uint8),np.ones((3,3),np.uint8))
    return src*keep[:, :, None]


def rigid_map(point, a, b, c, d):
    p, a, b, c, d = [np.asarray(v, dtype=float) for v in (point, a, b, c, d)]
    u, v = b-a, d-c
    den = float(np.dot(u, u))
    if den < 1e-6: return c
    cs = float(np.dot(u, v)) / den
    sn = float(u[0]*v[1] - u[1]*v[0]) / den
    x, y = p-a
    return c + [cs*x-sn*y, sn*x+cs*y]


def distance_segment(p, a, b):
    p, a, b = map(lambda a: np.asarray(a, dtype=float), (p,a,b))
    ab=b-a
    u=np.clip(np.dot(p-a, ab)/max(1e-9,np.dot(ab,ab)),0,1)
    return np.linalg.norm(p-(a+u*ab))


def bone_deform(point, sb, tb, style='leg'):
    a,b,c=sb; d,e,f=tb
    q1=rigid_map(point,a,b,d,e); q2=rigid_map(point,b,c,e,f)
    if style == 'leg':
        w = np.clip((point[1]-(b[1]-65))/130, 0, 1)
        w = w*w*(3-2*w)
        return q1*(1-w)+q2*w

    d1=distance_segment(point,a,b); d2=distance_segment(point,b,c)
    bias = 6 if style == 'reach' else 8
    w=(d1+bias)**2/((d1+bias)**2+(d2+bias)**2)
    q=q1*(1-w)+q2*w
    if style == 'reach':
        # The high-reach glove and cuff translate as one piece. Blend into
        # the forearm, while keeping the inside of the sleeve at the vest.
        t=smooth(float(np.clip((point[1]-325)/60,0,1)))
        hand=np.asarray(point)+np.asarray(f)-np.asarray(c)
        q=q*t+hand*(1-t)
        u=smooth(float(np.clip((point[0]-455)/65,0,1)))
        v=smooth(float(np.clip((point[1]-400)/45,0,1)))
        anchor=(1-u)*v
        return q*(1-anchor)+np.asarray(point)*anchor
    if style == 'low':
        # Preserve the complete glove, including its thumb, during the lower
        # descending reach; the vest-side sleeve remains fixed at the shoulder.
        t=smooth(float(np.clip((point[1]-(c[1]+2))/55,0,1)))
        u=smooth(float(np.clip((point[0]-254)/10,0,1)))
        hand_weight=(1-t)*(1-u)
        hand=np.asarray(point)+np.asarray(f)-np.asarray(c)
        q=q*(1-hand_weight)+hand*hand_weight
        u=smooth(float(np.clip((point[0]-235)/35,0,1)))
        v=smooth(float(np.clip((point[1]-475)/40,0,1)))
        anchor=u*v
        return q*(1-anchor)+np.asarray(point)*anchor
    return q


def mesh_warp(source, xs, ys, sb, tb, root, scale, style='leg'):
    """Forward-deform a regular triangular mesh and inverse sample each face."""
    output=np.zeros((CELL_H,CELL_W,4),dtype=np.uint8)
    source_grid=np.array([[(float(x),float(y)) for x in xs] for y in ys])
    target_grid=np.array([[screen(bone_deform((x,y),sb,tb,style), root, scale)
                           for x in xs] for y in ys])
    for row in range(len(ys)-1):
        for col in range(len(xs)-1):
            for ij in (((row,col),(row,col+1),(row+1,col+1)),
                       ((row,col),(row+1,col+1),(row+1,col))):
                sp=np.float32([source_grid[y,x] for y,x in ij]); dp=np.float32([target_grid[y,x] for y,x in ij])
                if abs(cv2.contourArea(dp)) < .01: continue
                x0=max(0,int(np.floor(dp[:,0].min()))-1); x1=min(CELL_W,int(np.ceil(dp[:,0].max()))+2)
                y0=max(0,int(np.floor(dp[:,1].min()))-1); y1=min(CELL_H,int(np.ceil(dp[:,1].max()))+2)
                if x1<=x0 or y1<=y0: continue
                local=dp-[x0,y0]
                M=cv2.getAffineTransform(sp,local.astype(np.float32))
                patch=cv2.warpAffine(source,M,(x1-x0,y1-y0),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
                tri=np.zeros((y1-y0,x1-x0),np.uint8)
                cv2.fillConvexPoly(tri,np.rint(local).astype(np.int32),255)
                target=output[y0:y1,x0:x1]
                target[tri>0]=patch[tri>0]
    return output


def affine(source, src_pivot, dst_pivot, root, scale, angle=0, brightness=1):
    """Rigidly place a source component by a joint (using premultiplied RGBA)."""
    co,si=math.cos(angle),math.sin(angle)
    x,y=screen(dst_pivot,root,scale); px,py=src_pivot
    M=np.float32([[scale*co,-scale*si,x-scale*(co*px-si*py)],
                  [scale*si,scale*co,y-scale*(si*px+co*py)]])
    out=cv2.warpAffine(source,M,(CELL_W,CELL_H),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_CONSTANT)
    if brightness!=1:
        out[:,:,:3]=(out[:,:,:3].astype(float)*brightness).clip(0,255).astype(np.uint8)
    return out


def remap_body(source, root, scale, xmove=0, ymove=0, phase=None, arm_sway=1):
    """Very small upper-body/arm movements via an invertible spatial warp."""
    yy,xx=np.mgrid[:CELL_H,:CELL_W].astype(np.float32)
    sy=(yy-GROUND)/scale+root[1]-ymove
    sx=(xx-CX)/scale+root[0]-xmove
    if phase is not None:
        # Opposed, small arm/pouch sway, with weights vanishing at shoulders.
        t=math.sin(phase*2*math.pi)
        v=np.clip((sy-500)/300,0,1)
        fore=np.exp(-((sx-325)/100)**4)*v
        far=np.exp(-((sx-493)/55)**4)*v
        pouch=np.exp(-((sx-268)/70)**4)*np.exp(-((sy-760)/100)**4)
        sx = sx - (t*(arm_sway*(15*fore-10*far)+5*pouch)).astype(np.float32)
    return cv2.remap(source,sx.astype(np.float32),sy.astype(np.float32),
                     cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)


def ik(hip, ankle, upper, lower, bend):
    hip=np.asarray(hip,float); ankle=np.asarray(ankle,float); delta=ankle-hip
    distance=float(np.linalg.norm(delta))
    if distance > upper+lower-0.2: raise ValueError(f'IK target is unreachable: {distance:.2f} > {upper+lower:.2f}')
    if distance < abs(upper-lower)+.2: raise ValueError('IK target too close')
    direction=delta/distance
    along=(upper*upper-lower*lower+distance*distance)/(2*distance)
    height=math.sqrt(max(0,upper*upper-along*along))
    return hip+along*direction+bend*height*np.array([direction[1],-direction[0]])


def lengths(b):
    return np.linalg.norm(np.array(b[1])-b[0]), np.linalg.norm(np.array(b[2])-b[1])


def smooth(q): return q*q*(3-2*q)


def step(phase, stride, lift):
    """Half a cycle planted, then an eased swing with a small foot clearance."""
    p=phase%1
    if p<.5:
        return stride-4*stride*p, 0., 0., True
    t=2*(p-.5)
    return -stride+2*stride*smooth(t), lift*math.sin(math.pi*t), .20*math.sin(2*math.pi*t), False


def ladder_step(phase, base, pitch):
    """Half a cycle on a world-fixed rung, then reach the next higher rung."""
    p=phase%1
    if p<.5:
        return base+2*pitch*p, True
    t=2*(p-.5)
    return base+pitch*(1-smooth(t)),False


def long_grip(phase):
    """A longer planted climbing hold, followed by a two-rung reach.

    The body moves two source-space rungs per cycle. Staggering the hands by
    half a cycle and holding for 75% leaves at least one grip planted.
    """
    p=phase%1
    if p<.75:
        return 200+200*p,True
    return 200+150*(1-smooth((p-.75)/.25)),False


def side_inputs():
    a=key('side-rig-v2.png')
    # Preserve the original upper body and hands, with enough hip to cover the
    # moving trouser roots. The separate leg artwork comes from the wider pose.
    upper=mask(a, polys=[[(297,758),(374,758),(391,796),(397,850),(377,884),(318,882),(296,853)],
                         [(470,742),(506,742),(530,777),(531,850),(512,870),(482,862)],
                         [(228,699),(311,699),(319,825),(300,839),(228,829)]],
               rects=[(0,0,719,825)])
    ref=key('side-neutral-right.png')
    back=mask(ref,polys=[[(271,805),(365,785),(401,824),(395,880),(374,937),
                          (364,980),(357,1000),(347,1020),(341,1040),(335,1060),
                          (324,1080),(301,1100),(284,1120),(257,1140),(251,1160),
                          (224,1180),(185,1201),(102,1170),(108,1150),(120,1120),
                          (130,1100),(147,1070),(150,1040),(190,1010),(210,980),
                          (220,942),(241,877),(260,824)]])
    front=mask(ref,polys=[[(381,790),(454,784),(477,815),(490,877),(503,940),(523,1000),
                           (532,1055),(538,1110),(570,1152),(550,1188),(508,1210),
                           (430,1208),(400,1180),(400,1160),(400,1140),(390,1120),
                           (375,1100),(378,1080),(385,1060),(385,1040),(383,1022),
                           (370,960),(363,900),(368,835)]])
    # Reuse one complete side-facing shoe; the moving boot is behind the
    # planted one, so it cannot obscure the visible contact at the floor.
    shoe=mask(a,polys=[[(245,1170),(350,1167),(363,1195),(365,1213),(373,1230),
                        (380,1245),(405,1260),(428,1285),(450,1300),(464,1320),
                        (461,1354),(427,1368),(290,1368),(234,1355),(233,1280)]])
    return upper,back,front,shoe


def side_frame(phase, inp, stride=95, stepper=step, lift=35, arm_sway=1):
    upper,back,front,shoe=inp; root=(390,1362); scale=.36
    bones=[((365,805),(267,1020),(175,1160)),((420,805),(459,1020),(502,1165))]
    grids=[(np.linspace(100,410,11),[785,825,870,920,970,1020,1070,1120,1160,1205]),
           (np.linspace(350,585,10),[785,825,870,920,970,1020,1070,1120,1160,1210])]
    steps=(stepper(phase,stride,lift),stepper(phase+.5,stride,lift))
    hipy=808+5*math.sin(4*math.pi*phase)
    targets=[]
    for hipx,(x,lift,theta,planted) in zip((390,420),steps):
        targets.append((hipx,np.array([405+x,1186-lift]),theta,planted))
    result=np.zeros((CELL_H,CELL_W,4),np.uint8); contacts=[]; legs=[]; boots=[]
    for i,(hipx,ankle,theta,planted) in enumerate(targets):
        hip=np.array([hipx,hipy])
        # A modest bend and full-width, individually traced pants avoid the
        # extreme IK kinks and duplicated narrow leg of the first study.
        knee=np.array([hipx+(ankle[0]-hipx)*.47+12*(1186-ankle[1])/35,
                       hipy+(ankle[1]-hipy)*.55])
        xs,ys=grids[i]
        leg=mesh_warp((back,front)[i],xs,ys,bones[i],(hip,knee,ankle),root,scale)
        if i==0: leg[:,:,:3]=(leg[:,:,:3].astype(float)*.90).astype(np.uint8)
        legs.append(leg)
        boots.append(affine(shoe,(306,1192),ankle,root,scale,theta,brightness=.90 if i==0 else 1))
        # Exact for a flat planted shoe; approximate when the shoe is rotated.
        sole=ankle+np.array([74,175])
        contacts.append({'point':screen(sole,root,scale).round(2).tolist(),'planted':bool(planted)})
    for leg in legs: result=over(result,leg)
    for i in sorted(range(2),key=lambda k: targets[k][3]): result=over(result,boots[i])
    result=over(result,remap_body(upper,root,scale,ymove=hipy-805,phase=phase,arm_sway=arm_sway))
    return to_image(clean_small_specks(result)),contacts


def ladder_inputs():
    a=key('back-climb-isolated.png')
    body=mask(a, polys=[[(224,180),(512,180),(512,390),(466,440),(450,463),(455,525),
                         (449,600),(462,689),(465,736),(466,770),(451,802),(370,812),(302,804),
                         (285,790),(218,796),(211,760),(228,692),(271,686),(270,515),
                         (282,459),(275,442),(260,390),(224,390)]])
    # Trim the vest along its real edge. Otherwise a stationary red fragment
    # from the old sleeve appears under the moving left arm.
    for y in range(487,611):
        edge=np.interp(y,[487,500,520,550,580,590,610],[268,271,274,279,284,285,288])
        body[y,:round(edge)]=0
    arm=mask(a,polys=[[(263,473),(286,489),(285,552),(259,609),(227,640),(187,632),
                        (169,608),(168,570),(179,518),(184,493),(230,484)]])
    glove=mask(a,polys=[[(175,401),(239,399),(258,448),(240,480),(232,516),
                         (180,516),(179,481),(171,448)]])
    low=np.maximum(arm,glove)  # Continuous sleeve / forearm / glove.

    raw=np.asarray(Image.open(SRC/'back-climb-reach-mid.png').convert('RGB'))
    reach=mask(key('back-climb-reach-mid.png'),
               polys=[[(507,237),(591,238),(594,323),(588,352),(592,400),(605,410),
                       (605,475),(586,495),(551,518),(500,545),(455,560),(446,487),
                       (469,463),(500,460),(515,442),(516,402),(523,358),(509,330),
                       (505,315),(503,302),(504,290),(508,278),(508,260)]])
    # The generated reach contains a little of its own blue vest. The separate
    # back-facing body is drawn over this sleeve, not the alternate vest.
    blue=(raw[:,:,2].astype(float)>raw[:,:,0].astype(float)*1.22)&(raw[:,:,2]>raw[:,:,1]*1.06)
    reach[440:][blue[440:]]=0
    leg=mask(a,polys=[[(371,745),(464,745),(496,791),(507,875),(494,1027),(478,1119),
                       (386,1126),(378,1040),(380,908),(365,828)]])
    shoe=mask(a,polys=[[(389,1104),(468,1105),(481,1137),(480,1150),(494,1180),
                        (499,1219),(482,1241),(383,1242),(379,1215),(382,1152)]])
    return body,low,reach,leg,shoe


def ladder_frame(phase,inp,lower_arms=False):
    body,low,reach,leg,shoe=inp; root=(360,1250); scale=.45; pitch=100
    left_foot=ladder_step(phase,1100,pitch); right_foot=ladder_step(phase+.5,1100,pitch)
    result=np.zeros((CELL_H,CELL_W,4),np.uint8); data={}
    # The earlier rear-view legs and their rung spacing are left unchanged.
    for name,flip,hipx,(sole_y,planted) in [('leftFoot',True,315,left_foot),('rightFoot',False,405,right_foot)]:
        if flip:
            leg_src=np.ascontiguousarray(leg[:,::-1]); shoe_src=np.ascontiguousarray(shoe[:,::-1])
            sb=((314,755),(281,960),(294,1118)); ankle_src=(294,1118); sole_src=(279,1238)
            xs=np.linspace(205,360,8); bend=-1; target_x=285
        else:
            leg_src=leg; shoe_src=shoe
            sb=((405,755),(438,960),(425,1118)); ankle_src=(425,1118); sole_src=(440,1238)
            xs=np.linspace(360,515,8); bend=1; target_x=435
        ankle=np.array([target_x,sole_y-(sole_src[1]-ankle_src[1])],float)
        hip=np.array([hipx,755.],float)
        knee=np.array([(hip[0]+ankle[0])*.5+bend*18,hip[1]+(ankle[1]-hip[1])*.53])
        pants=mesh_warp(leg_src,xs,[740,780,830,890,940,960,1000,1050,1100,1140],sb,
                        (hip,knee,ankle),root,scale)
        result=over(result,pants); result=over(result,affine(shoe_src,ankle_src,ankle,root,scale))
        sole=np.array([target_x+(sole_src[0]-ankle_src[0]),sole_y])
        data[name]={'point':screen(sole,root,scale).round(2).tolist(),'planted':bool(planted)}

    if lower_arms:
        # A separate lower-hand pose for descent, as in the user's reference.
        # Draw a continuous glove/forearm/sleeve and mirror it to the other side.
        hands=(('leftHand',False,ladder_step(phase+.5,400,pitch)),
               ('rightHand',True,ladder_step(phase,400,pitch)))
        for name,flip,(gy,planted) in hands:
            sb=((270,500),(197,590),(208,510)); shoulder=np.asarray(sb[0],float)
            wrist=np.array([208.,gy+95.]); elbow=np.array([197.,590+.55*(wrist[1]-510.)])
            warped=mesh_warp(low,np.linspace(165,290,15),
                             [390,405,420,435,450,465,480,495,510,525,540,555,570,585,600,615,630,645],
                             sb,(shoulder,elbow,wrist),root,scale,style='low')
            point=screen((210,gy),root,scale).round(2).tolist()
            if flip:
                mirrored=np.zeros_like(warped); mirrored[:,4:]=warped[:,::-1][:,:-4]; warped=mirrored
                point=mirror_point(point); point[0]+=3
            result=over(result,warped)
            data[name]={'point':point,'planted':bool(planted)}
    else:
        # High climbing reach alternates sides, with vertical rather than
        # side-to-side movement. The grip area is kept rigid and upright.
        hands=(('leftHand',True,long_grip(phase+.5)),('rightHand',False,long_grip(phase)))
        for name,flip,(gy,planted) in hands:
            sb=((460,480),(570,450),(560,350)); shoulder=np.asarray(sb[0],float)
            wrist=np.array([526.,gy+87.]); q=(gy-200.)/200.
            elbow=np.array([540+10*q,398+170*q])
            warped=mesh_warp(reach,np.linspace(440,610,18),
                             [225,240,255,275,295,315,335,355,375,395,410,425,440,455,470,485,500,515,530,545,560],
                             sb,(shoulder,elbow,wrist),root,scale,style='reach')
            point=screen((516,gy),root,scale).round(2).tolist()
            if flip:
                mirrored=np.zeros_like(warped); mirrored[:,7:]=warped[:,::-1][:,:-7]; warped=mirrored
                point=mirror_point(point); point[0]+=6
            result=over(result,warped)
            data[name]={'point':point,'planted':bool(planted)}
    result=over(result,remap_body(body,root,scale))
    if not lower_arms:
        # Close small antialiased seams at the vest/sleeve boundary only.
        alpha=result[:,:,3].copy()
        for y in range(239,279):
            for x in list(range(232,240))+list(range(145,153)):
                if alpha[y,x]<128 and max(alpha[y,x-3:x])>=128 and max(alpha[y,x+1:x+4])>=128:
                    result[y,x]=[29,20,30,255]
    return to_image(clean_small_specks(result)),data


def save_strip(name,frames):
    SHEETS.mkdir(parents=True,exist_ok=True)
    rows=math.ceil(len(frames)/COLS)
    out=Image.new('RGBA',(CELL_W*COLS,CELL_H*rows))
    for i,im in enumerate(frames): out.alpha_composite(im,((i%COLS)*CELL_W,(i//COLS)*CELL_H))
    out.save(SHEETS/f'{name}.webp','WEBP',lossless=True,method=4)


def preview_contacts(frames, contacts, kind, path, phases=None):
    # Temporary review image, not an asset. Rungs are drawn only underneath.
    cols=4; indices=[0,3,6,9,12,15,18,21]
    canvas=Image.new('RGB',(CELL_W*cols,CELL_H*2),'#253347')
    for j,i in enumerate(indices):
        bg=Image.new('RGB',(CELL_W,CELL_H),'#f0ece2'); d=ImageDraw.Draw(bg)
        if kind=='ladder':
            p=i/FRAMES if phases is None else phases[i]
            rung0=GROUND+(.45*(400-1250+200*p)); pitch=45
            d.rectangle((123,0,131,CELL_H),fill='#a78260');d.rectangle((253,0,261,CELL_H),fill='#a78260')
            for n in range(-20,30):
                yy=int(round(rung0+n*pitch));d.rectangle((127,yy-3,257,yy+3),fill='#9a7655')
        else:
            d.rectangle((0,int(GROUND),CELL_W,CELL_H),fill='#c9c4b8')
        bg.paste(frames[i],(0,0),frames[i])
        d=ImageDraw.Draw(bg)
        for k,item in (contacts[i].items() if kind=='ladder' else enumerate(contacts[i])):
            x,y=item['point']; col='#0bcb6c' if item['planted'] else '#fb7080'
            d.ellipse((x-4,y-4,x+4,y+4),fill=col,outline='#18273b')
        d.text((8,8),f'{kind} frame {i}',fill='#202020')
        canvas.paste(bg,((j%cols)*CELL_W,(j//cols)*CELL_H))
    canvas.save(path)



def full_pose_frame(source, phase, root, scale, kind='idle', palm=None):
    """Subtle single-drawing breathing/recoil; not an arm-raise transition."""
    yy,xx=np.mgrid[:CELL_H,:CELL_W].astype(np.float32)
    sy=(yy-GROUND)/scale+root[1]
    sx=(xx-CX)/scale+root[0]
    if kind=='idle':
        dx=3*math.sin(2*math.pi*phase); dy=3*math.sin(2*math.pi*phase)
    else:
        # Quick anticipation/return with a short settling tail, no translucent
        # frame blending or baked projectile; this stays on the held pose.
        t=phase
        impulse=math.exp(-4*t)*math.sin(7*math.pi*t)
        dx=3*impulse; dy=8*impulse
    weight=np.clip((1000-sy)/450,0,1)
    out=cv2.remap(source,(sx-dx*weight).astype(np.float32),(sy-dy*weight).astype(np.float32),
                  cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
    point=None
    if palm is not None:
        weight_p=np.clip((1000-palm[1])/450,0,1)
        point=screen((palm[0]+dx*weight_p,palm[1]+dy*weight_p),root,scale).round(2).tolist()
    return to_image(out),point


def pose_review(kind,frames,palms,angle,path):
    canvas=Image.new('RGB',(CELL_W*4,CELL_H),'#f0ece2')
    for j,i in enumerate((0,3,6,12)):
        bg=Image.new('RGB',(CELL_W,CELL_H),'#f0ece2');d=ImageDraw.Draw(bg)
        d.rectangle((0,int(GROUND),CELL_W,CELL_H),fill='#c9c4b8'); bg.paste(frames[i],(0,0),frames[i])
        d=ImageDraw.Draw(bg)
        if palms[i]:
            x,y=palms[i];d.ellipse((x-4,y-4,x+4,y+4),fill='#0bcb6c')
            d.line((x,y,x+40*math.cos(angle),y+40*math.sin(angle)),fill='#21aab7',width=3)
        d.text((8,8),f'{kind} frame {i}',fill='#202020')
        canvas.paste(bg,(j*CELL_W,0))
    canvas.save(path)


def mirror_frame(frame):
    # Mirror about the same x=192 anchor instead of the 191.5-pixel midpoint.
    out=Image.new('RGBA',frame.size)
    out.alpha_composite(ImageOps.mirror(frame),(1,0))
    return out


def mirror_point(point):
    return [round(CELL_W-point[0],2),point[1]]


def mirror_contacts(c):
    return [{'point':mirror_point(e['point']),'planted':e['planted']} for e in c]


def run_prototype(rebuild_approved=False):
    temp=ROOT/'build/energy-rig/prototype';temp.mkdir(parents=True,exist_ok=True)
    if rebuild_approved:
        meta={'version':1,'status':'unfinished animation study — not production ready',
              'cell':{'width':CELL_W,'height':CELL_H},'anchor':{'x':CX,'y':GROUND},
              'columns':COLS,'fps':FPS,'notes':[
                  'Generated pose art and mesh deformations need visual cleanup.',
                  'No arm-raise or change-of-facing transitions are provided.',
                  'Contact marks are approximate art landmarks; validate on your ladder.',
                  'Effects are not baked into these images.'
              ],'animations':{}}
    else:
        # Default rebuild touches only the four limbs-under-review states.
        # Retain the user's accepted idle and shooting sheets and metadata.
        meta=json.loads((PACK/'metadata.json').read_text(encoding='utf-8'))
        for name in ('Idle','Shoot_Up','Shoot_Up_Left','Shoot_Up_Right'):
            approved=meta['animations'][name]
            if not (PACK/approved['file']).is_file():
                raise FileNotFoundError(f'Missing preserved sheet for {name}; use --all only to recreate it')
    w, wc=zip(*(side_frame(i/FRAMES,side_inputs_cache) for i in range(FRAMES)))
    c, cc=zip(*(ladder_frame(i/FRAMES,ladder_inputs_cache) for i in range(FRAMES)))
    low, lc=zip(*(ladder_frame(i/FRAMES,ladder_inputs_cache,lower_arms=True) for i in range(FRAMES)))
    order=[(FRAMES-i)%FRAMES for i in range(FRAMES)]
    down=[low[i] for i in order]; down_contacts=[lc[i] for i in order]
    preview_contacts(w,wc,'walk',temp/'walk.png')
    preview_contacts(c,cc,'ladder',temp/'ladder.png')
    preview_contacts(down,down_contacts,'ladder',temp/'descend.png',phases=[i/FRAMES for i in order])
    def add(name,frames,**extra):
        save_strip('WIP_'+name,frames)
        meta['animations'][name]={'file':'sheets/WIP_'+name+'.webp','frameCount':len(frames),
                                  'fps':FPS,'columns':COLS,'loop':True,**extra}

    add('Walk_Right',w,rootMotionPerCycle=[136.8,0],
        frameData=[{'contacts':{'footA':x[0],'footB':x[1]}} for x in wc])
    lw=[mirror_frame(f) for f in w]; lwc=[mirror_contacts(x) for x in wc]
    add('Walk_Left',lw,rootMotionPerCycle=[-136.8,0],
        frameData=[{'contacts':{'footA':x[0],'footB':x[1]}} for x in lwc])
    add('Climb_Ladder',c,rootMotionPerCycle=[0,-90],rungPitch=45,
        frameData=[{'ladderPhase':i/FRAMES,'contacts':cc[i]} for i in range(FRAMES)])
    add('Descend_Ladder',down,rootMotionPerCycle=[0,90],rungPitch=45,
        frameData=[{'ladderPhase':source_i/FRAMES,'contacts':lc[source_i]} for source_i in order])
    if rebuild_approved:
        for name,source,root,scale,palm,angle in [
            ('Idle','front-idle.png',(360,1385),.36,None,0),
            ('Shoot_Up','shoot-up.png',(360,1388),.50,(390,430),-math.pi/2),
            ('Shoot_Up_Right','shoot-up-right.png',(360,1385),.47,(390,435),-math.pi/4),
        ]:
            a=key(source); frames,points=zip(*(full_pose_frame(a,i/FRAMES,root,scale,
                                            'idle' if name=='Idle' else 'shot',palm) for i in range(FRAMES)))
            pose_review(name,frames,points,angle,temp/(name+'.png'))
            extra={'rootMotionPerCycle':[0,0],'frameData':[{'palm':p} for p in points]}
            if palm is not None:
                extra['effectDirection']=[round(math.cos(angle),6),round(math.sin(angle),6)]
                extra['loop']=False
            add(name,frames,**extra)
            if name=='Shoot_Up_Right':
                add('Shoot_Up_Left',[mirror_frame(f) for f in frames],rootMotionPerCycle=[0,0],loop=False,
                    effectDirection=[-round(math.cos(angle),6),round(math.sin(angle),6)],
                    frameData=[{'palm':mirror_point(p)} for p in points])
    text=json.dumps(meta,indent=2,ensure_ascii=False)+'\n'
    (PACK/'metadata.json').write_text(text,encoding='utf-8')
    # A script, rather than fetch(), makes the preview work after extraction
    # through file:// as well as over HTTP.
    (PACK/'metadata.js').write_text('window.ENERGY_STUDY = '+text.rstrip()+';\n',encoding='utf-8')
    (temp/'contacts.json').write_text(json.dumps({'walk':wc,'climb':cc,'descend':down_contacts},indent=2))

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--all',action='store_true',
                        help='also regenerate the accepted idle and shooting sheets')
    args=parser.parse_args()
    side_inputs_cache=side_inputs(); ladder_inputs_cache=ladder_inputs()
    run_prototype(rebuild_approved=args.all)

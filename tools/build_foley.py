"""Bake a codec-independent, level-matched offline sample bank (miniaudio, numpy, scipy)."""
from pathlib import Path
import base64, json
import miniaudio as ma
import numpy as np
from scipy.signal import butter, sosfilt

root = Path(__file__).resolve().parents[1]
rate = 44100
# Select one clean action, not an entire sequence of barks, cries or ticks.
regions = {'crunch': (.016,.100), 'shot': (.185,.315), 'bark': (0, .40), 'clock': (0, .26), 'gull': (3.36, 4.06),
           'wood': (0, .36), 'blast': (0, 1.1), 'start': (0, .55)}

def level(x):
    # Perceptual proxy: de-emphasize sub-bass, weight presence, ignore silent gaps.
    y = sosfilt(butter(2, 80, fs=rate, btype='high', output='sos'), x)
    y += .58*sosfilt(butter(1, 1600, fs=rate, btype='high', output='sos'), y)
    powers = np.array([np.mean(w*w) for w in np.array_split(y,max(1,len(y)//882))])
    return np.sqrt(np.mean(powers[powers > powers.max()*.04]))

def pump_rack():
    # Original two-stroke pump-action foley: moving grit, steel rails and a
    # short locking clack. Seeded so rebuilding the bank gives the same cue.
    rng=np.random.default_rng(460);out=np.zeros(round(rate*.62))
    for at,dur,hz,weight in [(0,.135,1050,.75),(.12,.08,365,1),(.27,.14,1530,.95),(.397,.16,485,1.32)]:
        t=np.arange(round(rate*dur))/rate
        grit=sosfilt(butter(2,[650,7200],fs=rate,btype='bandpass',output='sos'),rng.normal(0,1,len(t)))
        if dur in (.135,.14):
            x=grit*(.35+.65*np.sin(2*np.pi*(85*t+250*t*t))**4)*np.sin(np.pi*t/dur)**.55
        else:
            x=grit*np.exp(-90*t)+sum(a*np.sin(2*np.pi*hz*r*t)*np.exp(-d*t) for a,r,d in [(1,1,68),(.44,2.45,52),(.22,6.1,83)])
        i=round(at*rate);out[i:i+len(t)]+=weight*x
    return out

def shattering_glass():
    # A brittle crack followed by overlapping inharmonic shard impacts.
    rng = np.random.default_rng(1960)
    t = np.arange(round(.66*rate))/rate
    crack = np.diff(rng.normal(size=len(t)), prepend=0)*np.exp(-105*t)
    for at in np.r_[0, np.sort(rng.uniform(.008, .39, 28))]:
        x = t[round(at*rate):] - at
        hz = rng.uniform(1320, 4300)
        strike = sum(a*np.sin(2*np.pi*hz*r*x)*np.exp(-rng.uniform(28,72)*x)
                     for a,r in [(1,1),(.46,1.61),(.23,2.43)])
        crack[round(at*rate):] += .45*np.exp(-6*at)*strike
    return crack

def plate_strike():
    # A hard tick, ringing inharmonic plate modes and a falling ricochet.
    rng=np.random.default_rng(101);t=np.arange(round(rate*.48))/rate
    attack=rng.normal(size=len(t))*np.exp(-420*t)
    ring=sum(a*np.exp(-d*t)*np.sin(2*np.pi*f*t) for f,d,a in
             [(932,18,.57),(1657,21,.62),(2579,23,.41),(3951,37,.26),(5440,58,.13)])
    return attack+ring+.36*np.sin(2*np.pi*(1190*t+105*(1-np.exp(-18*t))))*np.exp(-13*t)

def twin_acceleration():
    # Original uneven-fire V-twin. Raise engine speed continuously; the short
    # and long exhaust intervals stay audible on small speakers, not just bass.
    rng=np.random.default_rng(45);t=np.arange(round(1.48*rate))/rate
    rise=np.clip((t-.12)/1.13,0,1);rpm=980+3370*rise**1.3
    phase=np.cumsum(rpm/(120*rate))%1
    exhaust=np.zeros_like(t)
    for offset,weight in [(0,1),(.4375,.84)]:
        age=(phase-offset)%1*120/rpm
        exhaust+=weight*np.exp(-age*(175+65*rise))*(.68*np.cos(2*np.pi*99*age)+.52*np.cos(2*np.pi*295*age)+.32*np.cos(2*np.pi*596*age))
    rasp=sosfilt(butter(2,[320,1900],fs=rate,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    return (.58+.42*rise)*np.tanh(2.9*(exhaust+rasp*(.07+.21*np.abs(exhaust))))

bank = {}
sources = {p.stem:p for p in (root/'art/audio-sources').iterdir()
           if p.suffix in {'.mp3','.wav','.ogg'} and p.stem not in {'wood','start','engine','reload'}}
# These cues are synthesized; they must not depend on retired recordings merely
# to introduce their names into the bank.
for key in ('glass', 'metal', 'engine', 'reload'):
    sources[key] = None
for key,p in sorted(sources.items()):
    if key=='glass': x=shattering_glass()
    elif key=='metal': x=plate_strike()
    elif key=='engine': x=twin_acceleration()
    elif key=='reload': x=pump_rack()
    else: x=np.array(ma.decode_file(str(p), output_format=ma.SampleFormat.FLOAT32,
                     nchannels=1, sample_rate=rate).samples, dtype=float)
    lo,hi=regions.get(key,(0,len(x)/rate))
    # A hand-made recording puts its action where the performer put it, not at
    # the timestamp that suited the original source. If the fixed window holds
    # almost no energy, take the whole file and let the transient trim below
    # find the edges. The 2% threshold leaves the trimmed source windows alone.
    if key in regions:
        win=max(1,round(.01*rate)); energy=np.convolve(x*x,np.ones(win)/win,'same')
        if energy[round(lo*rate):round(hi*rate)].max()<energy.max()*.02: lo,hi=0,len(x)/rate
    x=x[round(lo*rate):round(hi*rate)]
    active=np.where(abs(x)>abs(x).max()*.018)[0];x=x[max(0,active[0]-130):active[-1]+440]
    x[:44]*=np.linspace(0,1,44); x[-440:]*=np.linspace(1,0,440)
    if key=='engine':
        x[:1323]*=np.linspace(0,1,1323); x[-5292:]*=np.linspace(1,0,5292)
    # Soft peak ceiling with iteration to keep every clip at the same gated level.
    gain=.105/level(x)
    for _ in range(8):
        result=.45*np.tanh(x*gain/.45);gain*=.105/level(result)
    print(f'{key:10} {20*np.log10(level(result)):.2f} dB weighted, peak {abs(result).max():.3f}')
    bank[key]=base64.b64encode((result*32767).astype('<i2').tobytes()).decode()
(root/'web/sample-bank.js').write_text('// Generated by tools/build_foley.py. Mono PCM16LE @ 44100 Hz.\nconst sampleBank='+json.dumps(bank)+';\n')

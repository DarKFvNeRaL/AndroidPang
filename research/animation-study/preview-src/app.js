/* Isolated review viewer. No game code or game state is imported or modified. */
'use strict';
(() => {
  // Capture a clean initial document, rather than saving transient button or
  // paused-state markup when the user downloads a copy mid-preview.
  const offlineMarkup = '<!doctype html>\n' + document.documentElement.outerHTML;
  const pack = JSON.parse(document.getElementById('assets').textContent);
  const meta = pack.metadata;
  const byId = id => document.getElementById(id);
  const arena = byId('arena'), detail = byId('detail');
  const contexts = [arena.getContext('2d'), detail.getContext('2d')];
  const images = {};
  const files = ['harbor', 'upper', 'upperBlink', 'idleLegs', 'climb', ...meta.gaits.map((_, i) => `gait${i}`)];
  const loaded = files.map(key => new Promise((resolve, reject) => {
    const image = images[key] = new Image();
    image.onload = resolve;
    image.onerror = () => reject(new Error(`Could not load ${key}`));
    image.src = pack.images[key];
  }));
  const descriptions = {
    idle: ['IDLE / BREATHING', 'A quieter hold.', 'A small breathing motion and blink, with the rifle kept in a steady high-ready position.'],
    walk: ['THE WALK STUDY', 'Steps that travel with the ground.', 'The stride follows distance, not a fixed timer. During flat-foot support, the planted shoe is held against the moving ground.'],
    fire: ['STANDING SHOT', 'A little give, then recovery.', 'Both hands stay on one upright rifle. The small downward recoil is visual only; no game rules are being changed.'],
    'move-fire': ['WALK + SHOOT', 'The same stride, under fire.', 'The retargeted leg motion keeps going while the upper body and rifle absorb the shot.'],
    'climb-up': ['LADDER / ASCENDING', 'Alternating toward the next rung.', 'The lower-body phase follows vertical travel. The view tracks the climber; hand placement is an approximation for review.'],
    'climb-down': ['LADDER / DESCENDING', 'The same action in reverse.', 'Descent reverses the distance-driven cycle. The rifle stays on the back strap while the hands are free.'],
    reaction: ['FALL / IMPACT', 'Weight, impact, recovery.', 'A separate illustrative drop and hit response, with a grounded landing and a short recovery. It does not change game physics.'],
  };
  const labels = {idle:'IDLE', walk:'WALKING', fire:'STANDING SHOT', 'move-fire':'WALK + SHOOT',
                  'climb-up':'CLIMBING UP', 'climb-down':'CLIMBING DOWN', reaction:'FALL + HIT'};
  const sequence = [
    ['idle', 1.8], ['walk', 2.8], ['move-fire', 2.4], ['fire', 1.8],
    ['climb-up', 2.1], ['climb-down', 1.2], ['reaction', 2.5],
  ];
  const sequenceLength = sequence.reduce((s, x) => s + x[1], 0);
  const motionButtons = [...document.querySelectorAll('[data-mode]')];
  const facingButtons = [...document.querySelectorAll('[data-facing]')];
  const rateButtons = [...document.querySelectorAll('[data-rate]')];
  const paceButtons = [...document.querySelectorAll('[data-pace]')];
  const state = {
    selected: 'walk', mode: 'walk', facing: 1, rate: 1, pace: 'base', paused: false,
    clock: 0, sequenceTime: 0, worldX: 310, walked: 0, climbDistance: 0,
    intensity: 1, rearMix: 0, shotAge: 10, reactionTime: 0, ready: false,
  };
  const firing = mode => mode === 'fire' || mode === 'move-fire';
  const moving = mode => mode === 'walk' || mode === 'move-fire';
  const climbing = mode => mode === 'climb-up' || mode === 'climb-down';
  const mod = (value, n) => ((value % n) + n) % n;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const approach = (v, target, amount) => v < target ? Math.min(target, v + amount) : Math.max(target, v - amount);

  function modeDescription() {
    const [kicker, title, body] = descriptions[state.mode];
    byId('note-kicker').textContent = kicker;
    byId('note-title').textContent = title;
    byId('note-body').textContent = body;
    const direction = climbing(state.mode) ? '' : ` · ${state.facing === 1 ? 'RIGHT' : 'LEFT'}`;
    byId('state-name').textContent = `${labels[state.mode]}${direction}`;
    const rate = state.rate === 1 ? '1×' : '¼×';
    if (climbing(state.mode)) byId('arena-meta').textContent = `98 U/S · ${rate}`;
    else byId('arena-meta').textContent = `${state.pace === 'base' ? 'BASE · 123.2' : 'BOOST · 154'} U/S · ${rate}`;
  }
  function setMode(next) {
    if (state.mode === next) return;
    const previous = state.mode;
    if (firing(next) && !firing(previous)) state.shotAge = 0;
    if (next === 'reaction') state.reactionTime = 0;
    state.mode = next;
    modeDescription();
  }
  function syncButtons(buttons, property, value) {
    for (const button of buttons) {
      const chosen = button.dataset[property] === String(value);
      button.classList.toggle('active', chosen);
      button.setAttribute('aria-pressed', String(chosen));
    }
  }
  function chooseMotion(mode) {
    state.selected = mode;
    state.sequenceTime = 0;
    for (const button of motionButtons) {
      const chosen = button.dataset.mode === mode;
      button.classList.toggle('selected', chosen);
      button.setAttribute('aria-pressed', String(chosen));
    }
    setMode(mode === 'sequence' ? 'idle' : mode);
    if (state.paused) {
      // While paused, show the selected pose immediately so Step is useful.
      state.rearMix = climbing(state.mode) ? 1 : 0;
      state.intensity = moving(state.mode) ? 1 : 0;
    }
    draw();
  }
  motionButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.selected));
    button.addEventListener('click', () => chooseMotion(button.dataset.mode));
  });
  facingButtons.forEach(button => button.addEventListener('click', () => {
    state.facing = Number(button.dataset.facing);
    syncButtons(facingButtons, 'facing', state.facing);
    modeDescription(); draw();
  }));
  rateButtons.forEach(button => button.addEventListener('click', () => {
    state.rate = Number(button.dataset.rate);
    syncButtons(rateButtons, 'rate', state.rate);
    modeDescription();
  }));
  paceButtons.forEach(button => button.addEventListener('click', () => {
    state.pace = button.dataset.pace;
    syncButtons(paceButtons, 'pace', state.pace);
    modeDescription();
  }));
  function togglePause() {
    state.paused = !state.paused;
    byId('pause').setAttribute('aria-pressed', String(state.paused));
    byId('pause').innerHTML = state.paused ? '<span aria-hidden="true">▶</span> Play' : '<span aria-hidden="true">Ⅱ</span> Pause';
    byId('step').disabled = !state.paused;
  }
  byId('pause').addEventListener('click', togglePause);
  byId('step').addEventListener('click', () => { if (state.paused && state.ready) { advance(1/60); draw(); } });
  byId('download').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([offlineMarkup], {type:'text/html;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = 'PopAttack-motion-preview.html';
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  });
  document.addEventListener('keydown', event => {
    if (event.target.closest('button, a, summary')) return;
    if (event.code === 'Space') { event.preventDefault(); togglePause(); }
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      event.preventDefault(); state.facing = event.code === 'ArrowLeft' ? -1 : 1;
      syncButtons(facingButtons, 'facing', state.facing); modeDescription(); draw();
    }
  });

  function advance(dt) {
    state.clock += dt;
    if (state.selected === 'sequence') {
      state.sequenceTime = mod(state.sequenceTime + dt, sequenceLength);
      let remaining = state.sequenceTime;
      for (const [mode, duration] of sequence) {
        if (remaining < duration) { setMode(mode); break; }
        remaining -= duration;
      }
    }
    state.rearMix = approach(state.rearMix, climbing(state.mode) ? 1 : 0, dt / .22);
    state.intensity = approach(state.intensity, moving(state.mode) ? 1 : 0, dt / .20);
    if (moving(state.mode)) {
      const speed = state.pace === 'base' ? meta.baseSpeed : meta.boostedSpeed;
      const distance = speed * dt;
      state.walked += distance;
      state.worldX += state.facing * distance;
    }
    if (climbing(state.mode)) state.climbDistance += (state.mode === 'climb-up' ? 1 : -1) * meta.climbSpeed * dt;
    if (firing(state.mode)) state.shotAge = mod(state.shotAge + dt, 1.12);
    else state.shotAge = 10;
    if (state.mode === 'reaction') state.reactionTime += dt;
  }
  function reaction() {
    if (state.mode !== 'reaction') return {lift:0, angle:0, squash:0};
    const t = mod(state.reactionTime, 2.5);
    if (t < .62) {
      const p = t / .62;
      // Keep the entire short-drop pose visible even in the close-up pane.
      return {lift:12 * (1 - p*p), angle:.11 * (1 - p), squash:0};
    }
    if (t < .94) return {lift:0, angle:0, squash:.11 * Math.sin(Math.PI * (t-.62)/.32)};
    const h = Math.max(0, t - 1.35);
    return {lift:0, angle:t > 1.35 ? -.16 * Math.exp(-h * 7) * Math.cos(h * 14) : 0, squash:0};
  }
  function drawAtlas(ctx, image, frame) {
    const unit = 70 / meta.cell[1];
    const col = frame % meta.columns, row = Math.floor(frame / meta.columns);
    ctx.drawImage(image, col * 256, row * 320, 256, 320,
                  -128 * unit, -meta.floor * unit, 256 * unit, 320 * unit);
  }
  function drawSingle(ctx, image) {
    const unit = 70 / meta.cell[1];
    ctx.drawImage(image, -128*unit, -meta.floor*unit, 256*unit, 320*unit);
  }
  function drawGait(ctx, image, frame) {
    const unit = 70 / meta.cell[1];
    const [x0,y0,x1,y1] = meta.gaitCrop, width=x1-x0, height=y1-y0;
    ctx.drawImage(image, (frame%meta.columns)*width, Math.floor(frame/meta.columns)*height, width, height,
                  (x0-128)*unit, (y0-meta.floor)*unit, width*unit, height*unit);
  }
  function drawLadder(ctx, x, feet, unitScale, offset, top, bottom) {
    ctx.save(); ctx.translate(x, feet); ctx.scale(unitScale, unitScale);
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#4a6570';
    ctx.beginPath(); ctx.moveTo(-13,top); ctx.lineTo(-13,bottom); ctx.moveTo(13,top); ctx.lineTo(13,bottom); ctx.stroke();
    ctx.lineWidth = .55; ctx.strokeStyle = '#d5e5db';
    ctx.beginPath(); ctx.moveTo(-13.4,top); ctx.lineTo(-13.4,bottom); ctx.moveTo(12.6,top); ctx.lineTo(12.6,bottom); ctx.stroke();
    // The rear shoe's measured bottom is about .43 units above the floor.
    const first = -10.43 + mod(offset, meta.rungPitch);
    const start = Math.ceil((top-first)/meta.rungPitch), end = Math.floor((bottom-first)/meta.rungPitch);
    for (let n = start; n <= end; n++) {
      const y = first + n * meta.rungPitch;
      ctx.strokeStyle = '#4a6570'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(-13,y); ctx.lineTo(13,y); ctx.stroke();
      ctx.strokeStyle = '#deeee6'; ctx.lineWidth = .55;
      ctx.beginPath(); ctx.moveTo(-12.5,y-.6); ctx.lineTo(12.5,y-.6); ctx.stroke();
    }
    ctx.restore();
  }
  function drawActor(ctx, x, feet, scale) {
    const r = reaction();
    const rear = state.rearMix > .5;
    // A limited-width pivot is only a provisional transition between the
    // side and rear drawings, not a finished rifle-reholstering animation.
    const turnWidth = Math.max(.60, Math.abs(1 - 2*state.rearMix));
    const phase = mod(state.walked / meta.strideUnits, 1);
    const frame = Math.floor(phase * meta.frames) % meta.frames;
    ctx.save(); ctx.translate(x, feet - r.lift*scale); ctx.scale(scale, scale);
    if (r.angle) ctx.rotate(state.facing * r.angle);
    ctx.scale((rear ? 1 : state.facing) * turnWidth * (1 + r.squash*.35), 1-r.squash);
    if (rear) {
      const climbPhase = mod(state.climbDistance / meta.climbStride, 1);
      drawAtlas(ctx, images.climb, Math.floor(climbPhase*meta.frames)%meta.frames);
    } else {
      let hip = meta.idleHipOffset;
      const level = Math.round(state.intensity * meta.gaits.length);
      if (level <= 0) drawSingle(ctx, images.idleLegs);
      else {
        const idx = Math.min(meta.gaits.length-1, level-1);
        const captureFrame = meta.sourceFrames[0] + frame/meta.frames*(meta.sourceFrames[1]-meta.sourceFrames[0]);
        const flatSupport = (captureFrame >= 70 && captureFrame <= 115) ||
                            (captureFrame >= 140 && captureFrame <= 165);
        // Compensate for the fraction of a stride after this atlas sample.
        // Without this, a pinned shoe would still jitter by up to a frame's
        // worth of travel as the character moves between discrete drawings.
        const correction = level === meta.gaits.length && flatSupport
          ? -(phase - frame/meta.frames)*meta.strideUnits : 0;
        ctx.save(); ctx.translate(correction, 0); drawGait(ctx, images[`gait${idx}`], frame); ctx.restore();
        hip = meta.gaits[idx].hipOffsets[frame];
      }
      const unit = 70/320;
      const recoil = firing(state.mode) && state.shotAge < .45 ? 1.55*Math.exp(-state.shotAge*11) : 0;
      const breath = Math.sin(state.clock * 2*Math.PI/3.2) * (.010 - .006*state.intensity);
      const pivotX = (meta.upperPivot[0]-128)*unit, pivotY = (meta.upperPivot[1]-meta.floor)*unit;
      ctx.save(); ctx.translate(0, hip*unit + recoil); ctx.translate(pivotX,pivotY);
      ctx.scale(1,1+breath); ctx.translate(-pivotX,-pivotY);
      const blink = !firing(state.mode) && mod(state.clock, 3.7) > 3.44 && mod(state.clock, 3.7) < 3.55;
      drawSingle(ctx, blink ? images.upperBlink : images.upper); ctx.restore();
      if (firing(state.mode) && state.shotAge < .23) {
        const mx=(meta.muzzle[0]-128)*unit, my=(meta.muzzle[1]-meta.floor+hip)*unit+recoil;
        const age=state.shotAge;
        ctx.save();
        if (age > .025) {
          const length = Math.min(42, (age-.025)*270);
          ctx.globalAlpha = Math.max(0, 1 - age/.23);
          ctx.strokeStyle = '#fff1a3'; ctx.lineWidth = .95; ctx.beginPath();
          ctx.moveTo(mx,my-2); ctx.lineTo(mx,my-2-length); ctx.stroke();
        }
        if (age < .08) {
          ctx.globalAlpha = 1-age/.08; ctx.fillStyle='#fff8c7';
          ctx.beginPath(); ctx.moveTo(mx,my-5);ctx.lineTo(mx+1.3,my-1);
          ctx.lineTo(mx+3.8,my);ctx.lineTo(mx+1.3,my+1);ctx.lineTo(mx,my+3);
          ctx.lineTo(mx-1.3,my+1);ctx.lineTo(mx-3.8,my);ctx.lineTo(mx-1.3,my-1);ctx.closePath();ctx.fill();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function shadow(ctx, x, y, scale, lift) {
    ctx.save(); ctx.globalAlpha=.22*Math.max(.2,1-lift/75);ctx.fillStyle='#172b2b';
    ctx.beginPath();ctx.ellipse(x,y,11*scale,2.3*scale,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function drawArena(ctx) {
    const w=arena.width, h=arena.height, floor=368;
    ctx.clearRect(0,0,w,h);
    const image=images.harbor, height=w*image.naturalHeight/image.naturalWidth;
    ctx.drawImage(image,0,floor-.846*height,w,height);
    // An unobtrusive ruler makes contact and drift visible against the quay.
    ctx.save();ctx.strokeStyle='#324a42a0';ctx.lineWidth=.75;
    for(let x=0;x<w;x+=20){ctx.beginPath();ctx.moveTo(x,floor+3);ctx.lineTo(x,floor+(x%100===0?9:6));ctx.stroke();}
    ctx.restore();
    const x=60+mod(state.worldX,w-120), rear=state.rearMix>.01;
    const feet=floor-54*state.rearMix;
    if(rear) {ctx.save();ctx.globalAlpha=Math.min(1,state.rearMix*2);drawLadder(ctx,x,feet,1,state.climbDistance,-feet,floor-feet);ctx.restore();}
    if(!rear)shadow(ctx,x,floor,1,reaction().lift);
    drawActor(ctx,x,feet,1);
  }
  function drawDetail(ctx) {
    const w=detail.width,h=detail.height,floor=255,z=3.55,x=w/2;
    ctx.fillStyle='#e4eadf';ctx.fillRect(0,0,w,h);
    // The inspection ruler follows world space in the enlarged view.
    ctx.strokeStyle='#c5d4c4';ctx.lineWidth=1;
    const spacing=25*z, offset=mod(state.worldX*z,spacing);
    for(let gx=-spacing-offset;gx<w+spacing;gx+=spacing){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,floor);ctx.stroke();}
    ctx.strokeStyle='#d1ddcf';for(let gy=43;gy<floor;gy+=53){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(w,gy);ctx.stroke();}
    ctx.fillStyle='#d5e2d2';ctx.fillRect(0,floor,w,h-floor);
    ctx.strokeStyle='#829e8c';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,floor+.5);ctx.lineTo(w,floor+.5);ctx.stroke();
    ctx.strokeStyle='#94ad9b';ctx.lineWidth=1;
    for(let gx=-spacing-offset;gx<w+spacing;gx+=spacing){ctx.beginPath();ctx.moveTo(gx,floor);ctx.lineTo(gx,floor+8);ctx.stroke();}
    const rear=state.rearMix>.01;
    if(rear){ctx.save();ctx.globalAlpha=Math.min(1,state.rearMix*2);drawLadder(ctx,x,floor,z,state.climbDistance,-floor/z,(h-floor)/z);ctx.restore();}
    if(!rear)shadow(ctx,x,floor,z,reaction().lift);
    drawActor(ctx,x,floor,z);
  }
  function draw() {
    if (!state.ready) return;
    contexts.forEach(ctx => {ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';});
    drawArena(contexts[0]); drawDetail(contexts[1]);
  }
  let previous = null;
  function tick(now) {
    if (previous === null) previous = now;
    const dt = Math.min(.05, Math.max(0, (now-previous)/1000)); previous=now;
    if (state.ready && !state.paused) {advance(dt*state.rate); draw();}
    requestAnimationFrame(tick);
  }
  byId('stride-value').textContent = meta.strideUnits.toFixed(1);
  modeDescription();
  Promise.all(loaded).then(() => {state.ready=true;draw();}).catch(error => {
    byId('note-title').textContent='Preview could not load';byId('note-body').textContent=error.message;
  });
  // A read-only snapshot makes an offline browser smoke test possible.
  window.motionLabState = () => ({...state, stride:meta.strideUnits});
  requestAnimationFrame(tick);
})();

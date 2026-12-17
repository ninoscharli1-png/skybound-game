/* SKYBOUND — 3D parkour game. Edit CONFIG and ROUTE to tune the game. */
(() => {
  "use strict";
  const CONFIG = {
    gravity: 22, jumpVelocity: 11.4, walkSpeed: 7.2, sprintSpeed: 10,
    playerHeight: 1.95, playerRadius: 0.27, cameraDistance: 7.2,
    cameraSensitivity: 0.004, climbReach: 2.35, climbDuration: 0.62,
    maxPixelRatio: 1.25
  };
  // [x, height, z, island radius]
  const ROUTE = [
    [0,0,0,8.2],
    [3,1.4,-1.2,1.95],
    [5.8,2.85,-3.5,1.62],
    [3.7,4.25,-6.5,1.68],
    [.1,5.7,-7.5,1.55],
    [-3.7,7.1,-5.9,1.78],
    [-5.9,8.55,-2.3,1.58],
    [-3.2,10,1.1,1.76],
    [.8,11.45,2.2,1.58],
    [4.3,12.9,.1,1.82],
    [5.6,14.35,3.8,1.55],
    [2.2,15.8,6.3,1.74],
    [-1.8,17.25,5.1,1.55],
    [-5.2,18.7,7.5,1.82],
    [-6.2,20.15,11.4,1.55],
    [-2.5,21.6,13.7,1.76],
    [1.7,23.05,11.9,1.55],
    [5.2,24.5,14.3,1.82],
    [4,25.95,18.1,1.55],
    [.2,27.4,20,1.74],
    [-3.8,28.85,18,1.55],
    [-5.5,30.3,21.9,1.82],
    [-1.8,31.75,24.7,1.55],
    [2.5,33.2,23.4,1.74],
    [5,34.65,26.7,2.8]
  ].map(([x,y,z,r])=>[x,y*1.5,z,r]);  const $ = id => document.getElementById(id);
  const mat = (color, roughness=.86) => new THREE.MeshStandardMaterial({color, roughness});
  const stage = $("game-stage"), overlay = $("game-overlay");
  const loading = $("loading-cover"), startButton = $("start-button");
  const restartButton = $("restart-button"), climbPrompt = $("climb-prompt");
  const message = $("game-message"), heightValue = $("height-value");
  const gemValue = $("gem-value"), levelValue = $("level-value"), timerValue = $("timer-value");
  const loadStored=(key,fallback)=>{try{const value=localStorage.getItem(key);return value===null?fallback:JSON.parse(value);}catch(_){return fallback;}};
  let THREE, scene, camera, renderer, player, rig, platforms=[], crystals=[], parkourSpecials=[];
  let arms=[], legs=[], playerMaterials={}, running=false, won=false, score=0, vy=0, grounded=true;
  let climbAction=null, yaw=0, pitch=.16, walkClock=0, landingClock=0, jumpVx=0, jumpVz=0, coyoteUntil=0, jumpBufferedUntil=0;
  let previousTime=0, runStartTime=0, timerEndTime=null, countdownEndsAt=0, countdownSoundNumber=0, boostUntil=0, speedUntil=0, shieldCharges=0, wallet=0, runnerPickups=[];
  let gameMode="parkour", parkourObjects=[], runnerGroup=null, runnerGates=[], runnerJumping=false, runnerJumpStart=0, runnerJumpCooldown=0, runnerJumpArmed=true, runnerStrafeVelocity=0, raceGroup=null, raceCar=null, raceDistance=0, raceSpeed=0, raceBoostPads=[], raceLateral=0, raceSteer=0, raceObstacles=[],raceTrackIndex=0,raceCarIndex=Number(loadStored("skybound-car-index",0))||0,raceNitro=100,raceDrift=0,raceCoins=[],raceGhost=null,raceGhostData=loadStored("skybound-race-ghost",[]),raceRunSamples=[],raceSampleClock=0,raceBestCoins=0, snowRushGroup=null, snowRushSled=null, snowRushObstacles=[], snowRushCoins=[], snowRushBoostPads=[], snowRushRamps=[], snowRushDistance=0, snowRushLateral=0, snowRushSteerVelocity=0, snowRushSpeed=0, snowRushJumpStart=0, snowRushJumping=false, snowRushJumpArmed=true, snowRushBoostUntil=0, snowRushBest=Number(loadStored("skybound-snow-best",0))||0;

  // Procedural, copyright-free ambient soundtrack and synthesized game effects.
  let audioContext=null,musicGain=null,effectsGain=null,engineOsc=null,engineGain=null,musicSource=null;
  let musicVolume=.35,effectsVolume=.65;
  function initAudio(){
    if(audioContext){if(audioContext.state==="suspended")audioContext.resume();return;}
    const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;
    try{
      audioContext=new AudioCtx();
      musicGain=audioContext.createGain();musicGain.gain.value=musicVolume;musicGain.connect(audioContext.destination);
      effectsGain=audioContext.createGain();effectsGain.gain.value=effectsVolume;effectsGain.connect(audioContext.destination);
      const rate=audioContext.sampleRate,duration=24,length=Math.floor(rate*duration),buffer=audioContext.createBuffer(1,length,rate),data=buffer.getChannelData(0);
      // Original, gentle block-piano arrangement: warm major-7th chords and a
      // slow, freely composed arpeggio. It aims for a dreamy sandbox-game mood.
      const chords=[[130.81,164.81,196,246.94],[110,130.81,164.81,196],[87.31,110,130.81,174.61],[98,123.47,146.83,196]];
      const arpeggios=[[261.63,329.63,392,493.88,392,329.63,293.66,392],
                       [220,261.63,329.63,392,329.63,261.63,293.66,392],
                       [174.61,220,261.63,349.23,261.63,220,196,261.63],
                       [196,246.94,293.66,392,293.66,246.94,220,293.66]];
      for(let i=0;i<length;i++){
        const t=i/rate,section=Math.floor(t/6)%4,local=t%6,fade=Math.min(1,t/1.5,(duration-t)/1.5);
        const chord=chords[section];let pad=0;
        for(let n=0;n<chord.length;n++){
          const f=chord[n],phase=2*Math.PI*f*t;
          pad+=Math.sin(phase+n*.23)*(.052/(1+n*.22))+Math.sin(phase*2)*.008;
        }
        data[i]=pad*.3*fade;
      }
      // Render soft piano-like notes into the buffer with a rounded attack
      // and a natural, short decay; note events are spaced 0.75 seconds apart.
      for(let section=0;section<4;section++){
        for(let note=0;note<8;note++){
          const start=Math.floor((section*6+note*.75)*rate),freq=arpeggios[section][note];
          const noteLength=Math.min(Math.floor(1.35*rate),length-start);
          for(let j=0;j<noteLength;j++){
            const t=j/rate,attack=1-Math.exp(-t*95),decay=Math.exp(-t*2.65);
            const fundamental=Math.sin(2*Math.PI*freq*t);
            const second=Math.sin(2*Math.PI*freq*2.01*t)*.24;
            const third=Math.sin(2*Math.PI*freq*3.98*t)*.055;
            data[start+j]+=(fundamental+second+third)*attack*decay*.105*fadeAt(start+j,length);
          }
        }
      }
      function fadeAt(index,total){const t=index/rate;return Math.min(1,t/1.5,(duration-t)/1.5);}
      musicSource=audioContext.createBufferSource();musicSource.buffer=buffer;musicSource.loop=true;musicSource.connect(musicGain);musicSource.start();
      engineOsc=audioContext.createOscillator();engineOsc.type="triangle";engineOsc.frequency.value=55;
      engineGain=audioContext.createGain();engineGain.gain.value=0;engineOsc.connect(engineGain);engineGain.connect(effectsGain);engineOsc.start();
    }catch(_){audioContext=null;}
  }
  // Musik bereits beim ersten Arcade-Tipp aktivieren – nicht erst beim ONLY-UP-Start.
  document.addEventListener("pointerdown",initAudio,{once:true,capture:true});
  document.addEventListener("keydown",initAudio,{once:true,capture:true});
  function setMusicVolume(value){musicVolume=clamp(Number(value)/100,0,1);if(musicGain)musicGain.gain.setTargetAtTime(musicVolume,audioContext.currentTime,.06);$("music-volume-value").textContent=Math.round(musicVolume*100)+"%";}
  function setEffectsVolume(value){effectsVolume=clamp(Number(value)/100,0,1);if(effectsGain)effectsGain.gain.setTargetAtTime(effectsVolume,audioContext.currentTime,.06);$("effects-volume-value").textContent=Math.round(effectsVolume*100)+"%";}
  function tone(startFreq,endFreq,duration,type="sine",volume=.22){
    if(!audioContext||!effectsGain||effectsVolume<=0)return;
    const now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();
    osc.type=type;osc.frequency.setValueAtTime(startFreq,now);osc.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq),now+duration);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(gain);gain.connect(effectsGain);osc.start(now);osc.stop(now+duration+.03);
  }
  function playCountdownSound(number){const pitch=number===3?520:number===2?660:820;tone(pitch,pitch*.72,.14,"square",.16);}
  function playJumpSound(){tone(230,640,.22,"sine",.2);}
  function playLaserSound(){tone(920,105,.34,"sawtooth",.19);}
  function playBoostSound(){tone(150,980,.48,"sawtooth",.17);}
  function playWinSound(){
    if(!audioContext||!effectsGain||effectsVolume<=0)return;
    const now=audioContext.currentTime;
    const notes=[{t:0,f:523.25,d:.22},{t:.16,f:659.25,d:.22},{t:.32,f:783.99,d:.28},{t:.56,f:1046.5,d:.62},{t:.56,f:659.25,d:.62},{t:.56,f:783.99,d:.62}];
    for(const note of notes){
      const osc=audioContext.createOscillator(),gain=audioContext.createGain(),start=now+note.t;
      osc.type="sine";osc.frequency.setValueAtTime(note.f,start);
      gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.2,start+.025);gain.gain.setValueAtTime(.16,start+note.d*.55);gain.gain.exponentialRampToValueAtTime(.0001,start+note.d);
      osc.connect(gain);gain.connect(effectsGain);osc.start(start);osc.stop(start+note.d+.03);
    }
  }
  function setEngineSound(active,speed=0){
    if(!audioContext||!engineOsc||!engineGain)return;
    const now=audioContext.currentTime;
    engineOsc.frequency.setTargetAtTime(48+Math.min(48,speed)*2.15,now,.08);
    engineGain.gain.setTargetAtTime(active?.045:0,now,.12);
  }
  function openSettings(){
    if(document.pointerLockElement)document.exitPointerLock?.();
    Object.keys(keys).forEach(k=>keys[k]=false);
    $("settings-modal").hidden=false;$("settings-modal").style.display="flex";$("settings-close").focus();
  }
  function closeSettings(){
    $("settings-modal").hidden=true;$("settings-modal").style.display="none";
    if(running)say("Einstellungen geschlossen.");
  }

  const keys=Object.create(null);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const smooth=t=>t*t*(3-2*t);
  const say=t=>{message.textContent=t;};
  let raceBest=Number(loadStored("skybound-car-best",0))||0;
  wallet=Math.max(0,Number(loadStored("skybound-wallet",0))||0);
  let ownedSkins=loadStored("skybound-owned-skins",["default"]);
  if(!Array.isArray(ownedSkins))ownedSkins=["default"];
  let selectedSkin=loadStored("skybound-selected-skin","default");
  const saveWallet=()=>{try{localStorage.setItem("skybound-wallet",String(wallet));}catch(_){}};
  const saveSkins=()=>{try{localStorage.setItem("skybound-owned-skins",JSON.stringify(ownedSkins));localStorage.setItem("skybound-selected-skin",JSON.stringify(selectedSkin));}catch(_){}};
  function updateShopUI(){
    $("shop-currency").textContent=String(wallet);
    $("gem-value").textContent=String(wallet);
    const hubCrystals=$("hub-crystals");if(hubCrystals)hubCrystals.textContent=String(wallet);
    document.querySelectorAll(".shop-buy").forEach(button=>{
      const item=button.dataset.shopItem,skin=item.startsWith("skin-"),owned=skin&&ownedSkins.includes(item);
      const cost=({jump:5,speed:7,shield:8,"skin-cyan":6,"skin-ember":6})[item];
      button.disabled=!owned&&wallet<cost;
      button.textContent=owned?(selectedSkin===item?"Ausgewählt":"Anziehen"):cost+" ✧ Kaufen";
    });
  }
  function openShop(){
    updateShopUI();
    if(document.pointerLockElement)document.exitPointerLock?.();
    Object.keys(keys).forEach(k=>keys[k]=false);
    const modal=$("shop-modal");
    if(!stage.contains(modal))stage.appendChild(modal);
    modal.hidden=false;
    modal.style.display="flex";
    modal.setAttribute("aria-hidden","false");
    $("shop-close").focus();
  }
  function closeShop(){
    const modal=$("shop-modal");
    modal.hidden=true;
    modal.style.display="none";
    modal.setAttribute("aria-hidden","true");
    if(running)say("Shop geschlossen. Klicke ins Spiel, um die Maussteuerung wieder zu aktivieren.");
  }
  function applySkin(skin){
    selectedSkin=skin;
    const palettes={default:[0x286f91,0x29364c,0xe37b42],"skin-cyan":[0x13b9d0,0x173d58,0x48f0ff],"skin-ember":[0xd94b32,0x482b39,0xffa044]};
    const colors=palettes[skin]||palettes.default;
    if(playerMaterials.hoodie){
      const glow=skin==="skin-cyan"?0x28eaff:skin==="skin-ember"?0xff5528:0x000000;
      [playerMaterials.hoodie,playerMaterials.pants,playerMaterials.pack].forEach((material,index)=>{
        material.color.setHex(colors[index]);
        material.emissive.setHex(glow);
        material.emissiveIntensity=skin==="default"?0:([.95,.42,1.25][index]);
        material.needsUpdate=true;
      });
    }
    saveSkins();updateShopUI();
  }
  function buyShopItem(item){
    const costs={jump:5,speed:7,shield:8,"skin-cyan":6,"skin-ember":6};
    const skin=item.startsWith("skin-");
    if(skin&&ownedSkins.includes(item)){applySkin(item);$("shop-feedback").textContent="Skin angezogen!";return;}
    const cost=costs[item];if(!cost)return;
    if(wallet<cost){$("shop-feedback").textContent="Dafür brauchst du noch "+(cost-wallet)+" Kristalle.";return;}
    wallet-=cost;saveWallet();
    if(item==="jump"){boostUntil=performance.now()+20000;$("shop-feedback").textContent="Feder-Sprung aktiv: 20 Sekunden stärkere Sprünge!";}
    if(item==="speed"){speedUntil=performance.now()+20000;$("shop-feedback").textContent="Speed-Schuhe aktiv: 20 Sekunden schneller!";}
    if(item==="shield"){shieldCharges++;$("shop-feedback").textContent="Schutzschild bereit: Der nächste Laser-Treffer wird abgefangen. Bestand: "+shieldCharges+".";}
    if(skin){ownedSkins.push(item);applySkin(item);$("shop-feedback").textContent="Neuer Skin freigeschaltet und angezogen!";}
    updateShopUI();
  }
  function error(text){
    loading.hidden=true;overlay.hidden=true;
    $("game-error").hidden=false;$("game-error-copy").textContent=text;
  }
  function texture(color,count,seed){
    const c=document.createElement("canvas");c.width=c.height=128;
    const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,128,128);
    let n=seed>>>0;const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
    for(let i=0;i<count;i++){x.globalAlpha=.05+rand()*.2;x.fillStyle=rand()>.5?"#f5efdc":"#29392e";x.beginPath();x.arc(rand()*128,rand()*128,.5+rand()*2,0,Math.PI*2);x.fill();}
    x.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=2;return t;
  }
  function addInstances(geometry,material,items){
    if(!items.length)return;
    const mesh=new THREE.InstancedMesh(geometry,material,items.length),o=new THREE.Object3D();
    items.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.rotation.set(p.rx||0,p.ry||0,p.rz||0);o.scale.setScalar(p.s||1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
    mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);
  }
  function buildWorld(){
    scene=new THREE.Scene();scene.background=new THREE.Color(0x8bbbd5);scene.fog=new THREE.Fog(0x8bbbd5,55,145);
    camera=new THREE.PerspectiveCamera(67,1,.1,190);
    renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,CONFIG.maxPixelRatio));
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
    renderer.shadowMap.enabled=false;renderer.setSize(stage.clientWidth,stage.clientHeight,false);
    renderer.domElement.setAttribute("aria-label","Skybound 3D-Parkour-Spiel");renderer.domElement.tabIndex=0;
    stage.insertBefore(renderer.domElement,stage.firstChild);
    scene.add(new THREE.HemisphereLight(0xeaf7ff,0x354354,2.25));
    const glowLight=new THREE.PointLight(0x67d9ff,1.25,42);glowLight.position.set(0,18,5);scene.add(glowLight);
    const sun=new THREE.DirectionalLight(0xffe9c8,2.7);sun.position.set(-24,38,24);scene.add(sun);
    const fill=new THREE.DirectionalLight(0xa6d4ed,.55);fill.position.set(20,14,-18);scene.add(fill);
    const grass=new THREE.MeshStandardMaterial({map:texture("#548f4e",1100,37),roughness:.92});
    const platformThemes=[
      [0x548f4e,0x668f57,0x527f68,0x718e58,0x4c806e],
      [0x548f4e,0x668f57,0x527f68,0x718e58,0x4c806e],
      [0x5b9eae,0x78c2d1,0x477eaa,0xb0e7ee,0x568fae],
      [0x654f9c,0x8065bd,0x4d4388,0xb078d0,0x574d9d]
    ].map((palette,theme)=>palette.map(color=>new THREE.MeshStandardMaterial({color,roughness:.82,emissive:color,emissiveIntensity:.035})));
    const crystalGlow=new THREE.MeshStandardMaterial({color:0x6beaff,metalness:.35,roughness:.18,emissive:0x087b9c,emissiveIntensity:1.1});
    const runeGold=mat(0xf1c978,.42);
    const rock=new THREE.MeshStandardMaterial({map:texture("#76675b",700,86),roughness:1});
    const rockDark=mat(0x55504c,1),moss=mat(0x50764a,1),bark=mat(0x70482f,1);
    const leaf=mat(0x28754a,1),leaf2=mat(0x4b9856,1),gold=mat(0xffd36b,.35);
    const rocks=[],tufts=[],trunks=[],crowns=[];
    platforms=[];parkourSpecials=[];
    ROUTE.forEach((p,i)=>{
      const [x,y,z,r]=p,group=new THREE.Group();group.position.set(x,y,z);
      const moving=i>2&&i<ROUTE.length-2&&i%7===3,vanishing=false;
      const side=new THREE.Mesh(new THREE.CylinderGeometry(r*.98,r*.48,1.65,28,3),rock);
      side.position.y=-.83;group.add(side);
      const top=new THREE.Mesh(new THREE.CircleGeometry(r*.98,40),i===0?grass:platformThemes[Math.floor(i/6)%platformThemes.length][i%5]);
      top.rotation.x=-Math.PI/2;top.position.y=.008;group.add(top);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(r*.94,.045,6,40),i%4===0?runeGold:moss);
      rim.rotation.x=Math.PI/2;rim.position.y=.012;group.add(rim);
      scene.add(group);
      const platformData={x,y,z,homeX:x,radius:r,top:y,bottom:y-1.66,index:i,group,moving,vanishing,triggeredAt:0,vanished:false};
      platforms.push(platformData);
      if(moving||vanishing)parkourSpecials.push(platformData);
      if(moving){const arrows=new THREE.Mesh(new THREE.TorusGeometry(.24,.035,5,18),crystalGlow);arrows.rotation.x=Math.PI/2;arrows.position.set(0,.08,0);group.add(arrows);}
      if(i>0&&i%3===0){
        const halo=new THREE.Mesh(new THREE.TorusGeometry(r*.66,.025,5,36),crystalGlow);
        halo.rotation.x=Math.PI/2;
        if(moving||vanishing){halo.position.set(0,.025,0);group.add(halo);}
        else{halo.position.set(x,y+.025,z);scene.add(halo);}
      }
      if(i>0&&i%4===2){
        const marker=new THREE.Group();
        if(moving||vanishing){marker.position.set(r*.56,.12,-r*.48);group.add(marker);}
        else{marker.position.set(x+r*.56,y+.12,z-r*.48);scene.add(marker);}
        const shard=new THREE.Mesh(new THREE.OctahedronGeometry(.22),crystalGlow);shard.scale.set(.65,1.65,.65);marker.add(shard);
        const base=new THREE.Mesh(new THREE.CylinderGeometry(.22,.3,.12,7),runeGold);base.position.y=-.12;marker.add(base);
      }
      for(let k=0;k<3;k++){
        const a=i*2.4+k*2.1,rr=r*(.48+(k%2)*.24),lx=Math.cos(a)*rr,lz=Math.sin(a)*rr,sc=.7+(k%3)*.18;
        if(moving){const deco=new THREE.Mesh(new THREE.DodecahedronGeometry(.24*sc,0),rockDark);deco.position.set(lx,-.28-(k%2)*.28,lz);deco.rotation.y=a;group.add(deco);}
        else rocks.push({x:x+lx,y:y-.28-(k%2)*.28,z:z+lz,s:sc,ry:a});
      }
      for(let k=0;k<4;k++){
        const a=i*1.7+k*Math.PI/2,rr=r*(.68+(k%2)*.08),lx=Math.cos(a)*rr,lz=Math.sin(a)*rr;
        if(moving){const tuft=new THREE.Mesh(new THREE.ConeGeometry(.05,.25,4),leaf2);tuft.position.set(lx,.04,lz);tuft.rotation.y=a;group.add(tuft);}
        else tufts.push({x:x+lx,y:y+.04,z:z+lz,ry:a});
      }
      if(i>1&&i<ROUTE.length-2&&i%5===2){
        const a=i*2.3,tx=Math.cos(a)*r*.5,tz=Math.sin(a)*r*.5;
        if(moving){
          const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.1,.15,1.25,6),bark);trunk.position.set(tx,.62,tz);group.add(trunk);
          for(let k=0;k<4;k++){const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.45,0),leaf);crown.position.set(tx+Math.sin(k*1.57)*.3,1.5+(k%2)*.3,tz+Math.cos(k*1.57)*.3);crown.scale.setScalar(.58+(k%2)*.12);group.add(crown);}
        }else{
          trunks.push({x:x+tx,y:y+.62,z:z+tz});
          for(let k=0;k<4;k++)crowns.push({x:x+tx+Math.sin(k*1.57)*.3,y:y+1.5+(k%2)*.3,z:z+tz+Math.cos(k*1.57)*.3,s:.58+(k%2)*.12});
        }
      }
      if(i===ROUTE.length-1){
        const arch=new THREE.Group();
        [-1.25,1.25].forEach(px=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(.09,.12,2.8,8),gold);post.position.set(px,1.4,-.65);arch.add(post);});
        const beam=new THREE.Mesh(new THREE.BoxGeometry(2.7,.17,.18),gold);beam.position.set(0,2.8,-.65);arch.add(beam);group.add(arch);
      }
    });
    addInstances(new THREE.DodecahedronGeometry(.24,0),rockDark,rocks);
    addInstances(new THREE.ConeGeometry(.05,.25,4),leaf2,tufts);
    addInstances(new THREE.CylinderGeometry(.1,.15,1.25,6),bark,trunks);
    addInstances(new THREE.IcosahedronGeometry(.45,0),leaf,crowns);
    const mountain=mat(0x718da4,1);
    const farRidge=mat(0x9ab6c4,1);
    for(let i=0;i<22;i++){
      const a=i*Math.PI*2/22,dist=58+(i%4)*7;
      const m=new THREE.Mesh(new THREE.ConeGeometry(5+i%4,17+i%5*3,7),i%3===0?farRidge:mountain);
      m.position.set(Math.sin(a)*dist,5+i%4*2,Math.cos(a)*dist);scene.add(m);
    }
    const starGeo=new THREE.BufferGeometry(),starPositions=[];
    for(let i=0;i<260;i++){const a=i*2.399,r=65+(i%7)*7;starPositions.push(Math.cos(a)*r,12+(i%19)*2.7,Math.sin(a)*r);}
    starGeo.setAttribute("position",new THREE.Float32BufferAttribute(starPositions,3));
    const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xe7f7ff,size:.22,transparent:true,opacity:.7}));
    scene.add(stars);
    const cloudGeo=new THREE.SphereGeometry(1,12,8),cloudMat=new THREE.MeshLambertMaterial({color:0xfafcff,transparent:true,opacity:.68}),clouds=[];
    for(let i=0;i<18;i++)for(let k=0;k<4;k++)clouds.push({x:Math.sin(i*2.31)*43+k*1.15,y:(i*3.8)%63,z:Math.cos(i*2.31)*39,s:1.15+(k%2)*.32});
    addInstances(cloudGeo,cloudMat,clouds);

    buildCity();buildPlayer();buildCrystals();buildShop();
    parkourObjects=scene.children.filter(object=>object!==player);
    if (window.ResizeObserver) new ResizeObserver(resizeRenderer).observe(stage);
    else window.addEventListener("resize", resize);
  }
  function buildCity(){
    const groundY=-9.4;
    const groundMat=mat(0x263746,1),roadMat=mat(0x354452,1),lineMat=mat(0xe8c978,.65);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(170,170),groundMat);
    ground.rotation.x=-Math.PI/2;ground.position.set(0,groundY-.12,8);scene.add(ground);
    const roadGeo=new THREE.BoxGeometry(2.1,.035,150);
    for(const x of [-45,-27,27,45]){
      const road=new THREE.Mesh(roadGeo,roadMat);road.position.set(x,groundY+.01,8);scene.add(road);
    }
    const crossGeo=new THREE.BoxGeometry(150,.035,2.1);
    for(const z of [-27,-9,45,63]){
      const road=new THREE.Mesh(crossGeo,roadMat);road.position.set(0,groundY+.01,z);scene.add(road);
    }
    const palette=[0x526b7b,0x697b88,0x7e7770,0x526078,0x8b786b,0x536c69,0x6b7182];
    const windowMat=new THREE.MeshStandardMaterial({color:0xffd98a,emissive:0x9c6426,emissiveIntensity:.48,roughness:.4});
    const windows=[];
    let seed=731;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let gx=-5;gx<=5;gx++)for(let gz=-4;gz<=7;gz++){
      const x=gx*9+(rand()-.5)*2.2,z=gz*9+8+(rand()-.5)*2.2;
      if(Math.abs(x)<18&&z>-17&&z<37)continue;
      if(rand()<.12)continue;
      const w=5+rand()*2.1,d=5+rand()*2.1,h=6+rand()*13;
      const buildingMat=mat(palette[Math.floor(rand()*palette.length)],.82);
      const building=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),buildingMat);
      building.position.set(x,groundY+h/2,z);scene.add(building);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.22,.22,d+.22),mat(0x354655,.9));
      roof.position.set(x,groundY+h+.08,z);scene.add(roof);
      // Lit windows on the two sides facing the parkour route.
      const frontZ=z+d/2+.035;
      for(let row=1;row<h/2.2;row++)for(let col=0;col<Math.max(2,Math.floor(w/1.35));col++){
        if(rand()<.24)continue;
        windows.push({x:x-w/2+.75+col*1.3,y:groundY+row*2.15,z:frontZ});
      }
      if(rand()>.48){
        const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.035,.055,1.4,5),lineMat);
        antenna.position.set(x,groundY+h+.85,z);scene.add(antenna);
      }
    }
    const windowMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.62,.9,.07),windowMat,windows.length);
    const obj=new THREE.Object3D();
    windows.forEach((p,i)=>{obj.position.set(p.x,p.y,p.z);obj.updateMatrix();windowMesh.setMatrixAt(i,obj.matrix);});
    windowMesh.instanceMatrix.needsUpdate=true;scene.add(windowMesh);
    // Small illuminated street lamps around the outer blocks.
    const poleMat=mat(0x293946,.75),lampMat=new THREE.MeshStandardMaterial({color:0xffe4a8,emissive:0xffbd55,emissiveIntensity:1.4});
    for(const x of [-24,24])for(let z=-18;z<=54;z+=12){
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.075,3.1,6),poleMat);
      pole.position.set(x,groundY+1.55,z);scene.add(pole);
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(.19,8,6),lampMat);
      bulb.position.set(x,groundY+3.15,z);scene.add(bulb);
    }
  }

  function runnerCurveX(z){
    const progress=(8-z)/184;
    return Math.sin(progress*Math.PI*2.15)*2.35+Math.sin(progress*Math.PI*4.1)*.75;
  }
  function buildRunnerMap(){
    if(runnerGroup)return;
    runnerGroup=new THREE.Group();scene.add(runnerGroup);
    runnerGroup.add(new THREE.HemisphereLight(0xd9efff,0x172438,2.1));
    const sun=new THREE.DirectionalLight(0xffffff,2.1);sun.position.set(-8,18,12);runnerGroup.add(sun);
    // Colorful little houses stay beside the Laser Run track, never on it.
    const houseColors=[0x2588b8,0xe65b83,0x37a88a,0x8d68c9,0xe6a33d,0x3e70bd,0xd65e45];
    const windowColors=[0x8ff6ff,0xffe58a,0xffa9df];
    const houseGroundMat=new THREE.MeshStandardMaterial({color:0x777d84,roughness:.96,metalness:.02});
    for(let i=0;i<14;i++){
      const z=4-i*13,center=runnerCurveX(z);
      for(const side of [-1,1]){
        const width=3.1+(i%3)*.45,depth=3.8+(i%2)*.55,height=4.8+(i*5%7);
        const x=center+side*(9.5+width/2);
        const houseGround=new THREE.Mesh(new THREE.BoxGeometry(width+2.2,.18,depth+2.2),houseGroundMat);
        houseGround.position.set(x,-.44,z);runnerGroup.add(houseGround);
        const color=houseColors[(i+(side===1?3:0))%houseColors.length];
        const houseMat=new THREE.MeshStandardMaterial({color,roughness:.78,metalness:.08});
        const house=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),houseMat);
        house.position.set(x,height/2-.35,z);runnerGroup.add(house);
        const roofMat=new THREE.MeshStandardMaterial({color:houseColors[(i+2)%houseColors.length],roughness:.7});
        const roof=new THREE.Mesh(new THREE.ConeGeometry(width*.78,1.25,4),roofMat);
        roof.rotation.y=Math.PI/4;roof.position.set(x,height+.25,z);runnerGroup.add(roof);
        const windowMat=new THREE.MeshStandardMaterial({color:windowColors[i%windowColors.length],emissive:windowColors[i%windowColors.length],emissiveIntensity:.75});
        for(let row=0;row<Math.max(1,Math.floor((height-1)/2.2));row++)for(const front of [-1,1]){
          const pane=new THREE.Mesh(new THREE.BoxGeometry(.62,.78,.08),windowMat);
          pane.position.set(x+(front===-1?-width*.23:width*.23),1.15+row*2.05,z+front*(depth/2+.045));runnerGroup.add(pane);
        }
      }
    }
    const floorMat=mat(0x202c3c,.92),edgeMat=mat(0x36d9e8,.35);
    const dashMat=mat(0x91a9bb,.45);
    // The track is built from short sections following a winding center line.
    for(let z=9;z>-188;z-=2){
      const center=runnerCurveX(z);
      const floor=new THREE.Mesh(new THREE.BoxGeometry(11.5,.5,2.15),floorMat);
      floor.position.set(center,-.28,z-1);runnerGroup.add(floor);
      // Keep the running surface clear: no decorative rails or lane markings.
    }
    const postMat=mat(0x60778a,.55),laserMat=new THREE.MeshStandardMaterial({color:0xff315d,emissive:0xff174b,emissiveIntensity:2.4});
    runnerGates=[];runnerPickups=[];
    for(let i=0;i<15;i++){
      const z=-12-i*10.5,center=runnerCurveX(z),gap=center+(i%2===0?-2.35:2.35),beamY=i%3===1?1.45:.78;
      for(const side of [-1,1]){
        const post=new THREE.Mesh(new THREE.BoxGeometry(.22,2.8,.22),postMat);post.position.set(center+side*5.25,1.15,z);runnerGroup.add(post);
      }
      for(const side of [-1,1]){
        const start=side===-1?center-5.15:gap+.92,end=side===-1?gap-.92:center+5.15;
        const width=end-start;if(width<=0)continue;
        const beam=new THREE.Mesh(new THREE.BoxGeometry(width,.12,.12),laserMat);beam.position.set((start+end)/2,beamY,z);runnerGroup.add(beam);
      }
      const glow=new THREE.Mesh(new THREE.BoxGeometry(1.75,.035,.22),edgeMat);glow.position.set(gap,.08,z);runnerGroup.add(glow);
      runnerGates.push({z,gap,beamY});
      if(i%2===0){
        const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.32),new THREE.MeshStandardMaterial({color:0x55eaff,emissive:0x087b9c,emissiveIntensity:1,metalness:.4,roughness:.2}));
        crystal.position.set(gap,.95,z-3.4);runnerGroup.add(crystal);runnerPickups.push({mesh:crystal,collected:false});
      }
    }
    const finishMat=mat(0xffd36b,.35);
    const finish=new THREE.Mesh(new THREE.TorusGeometry(2.1,.16,8,32),finishMat);finish.position.set(runnerCurveX(-176),1.6,-176);runnerGroup.add(finish);
  }


  function snowRushCurveX(z){
    const p=Math.max(0,(12-z)/620);
    return Math.sin(p*Math.PI*3.4)*10.5+Math.sin(p*Math.PI*7.2)*3.8+Math.sin(p*Math.PI*1.7)*4.2+Math.sin(p*Math.PI*11.5)*1.25;
  }
  function buildSnowRush(){
    if(snowRushGroup)return;
    snowRushGroup=new THREE.Group();scene.add(snowRushGroup);snowRushObstacles=[];snowRushCoins=[];
    snowRushGroup.add(new THREE.HemisphereLight(0xeaf8ff,0x456078,2.35));
    const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(-18,28,14);snowRushGroup.add(sun);
    const snow=mat(0xeaf5fb,.96),ice=mat(0x9dd8ec,.42),edge=mat(0x6bdcf4,.3),deep=mat(0x7899b0,1);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(520,820),deep);ground.rotation.x=-Math.PI/2;ground.position.set(0,-1.1,-300);snowRushGroup.add(ground);
    // Alpine sky gradient, distant glaciers and a luminous aurora.
    const skyGeo=new THREE.SphereGeometry(430,32,20),skyPos=skyGeo.attributes.position,skyColors=[];
    const skyTop=new THREE.Color(0x15385c),skyMid=new THREE.Color(0x75b9d0),skyLow=new THREE.Color(0xe5f5f7);
    for(let i=0;i<skyPos.count;i++){const t=Math.max(0,Math.min(1,(skyPos.getY(i)/430+0.12)/1.12));const col=t>.45?skyMid.clone().lerp(skyTop,(t-.45)/.55):skyLow.clone().lerp(skyMid,t/.45);skyColors.push(col.r,col.g,col.b);}
    skyGeo.setAttribute("color",new THREE.Float32BufferAttribute(skyColors,3));
    const sky=new THREE.Mesh(skyGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false}));sky.position.y=30;snowRushGroup.add(sky);
    const glacierMats=[0x8bb6c9,0xb7d6df,0x7399b1].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
    for(let i=0;i<9;i++){const side=i%2?1:-1,z=15-i*70,x=snowRushCurveX(z)+side*(62+(i%3)*10);const peak=new THREE.Mesh(new THREE.ConeGeometry(17+(i%4)*4,30+(i%3)*9,6),glacierMats[i%3]);peak.position.set(x,13,z);peak.rotation.z=side*.08;snowRushGroup.add(peak);}
    const auroraMat=new THREE.MeshBasicMaterial({color:0x58f2d0,transparent:true,opacity:.32});
    for(let band=0;band<2;band++){const pts=[];for(let j=0;j<=20;j++){const t=j/36;pts.push(new THREE.Vector3(-155+t*310,48+Math.sin(t*Math.PI*3+band)*5+band*5,-100-t*390));}const ribbon=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,.55+band*.12,4,false),auroraMat);snowRushGroup.add(ribbon);}
    const frozenLake=new THREE.Mesh(new THREE.CircleGeometry(58,48),new THREE.MeshStandardMaterial({color:0x9bd5e2,metalness:.28,roughness:.18,transparent:true,opacity:.62}));frozenLake.rotation.x=-Math.PI/2;frozenLake.position.set(68,-.98,-270);snowRushGroup.add(frozenLake);
    // Cozy alpine ski village: timber chalets, warm windows and snowy roofs.
    const chaletWallMats=[0x80583f,0x9a6948,0x654a3b,0xb07b50].map(color=>new THREE.MeshStandardMaterial({color,roughness:.9}));
    const chaletRoofMats=[0x354b5a,0x465d6a,0x5b4c45].map(color=>new THREE.MeshStandardMaterial({color,roughness:.82}));
    const timberMat=new THREE.MeshStandardMaterial({color:0x493329,roughness:.9});
    const windowMat=new THREE.MeshStandardMaterial({color:0xffd88a,emissive:0xffa83b,emissiveIntensity:.7,roughness:.35});
    const snowRoofMat=new THREE.MeshStandardMaterial({color:0xf1f8fb,roughness:1});
    const chaletGeo=new THREE.BoxGeometry(1,1,1),roofGeo=new THREE.ConeGeometry(1,1,4),windowGeo=new THREE.BoxGeometry(.42,.55,.055),beamGeo=new THREE.BoxGeometry(.12,1.1,.12);
    for(let i=0;i<15;i++){
      const z=4-i*43,curve=snowRushCurveX(z);
      for(const side of [-1,1]){
        const x=curve+side*(36+(i%3)*5),scale=1+(i%3)*.16;
        const chalet=new THREE.Group();chalet.position.set(x,0,z);chalet.rotation.y=side*.12;
        const wall=new THREE.Mesh(chaletGeo,chaletWallMats[(i+(side>0?1:0))%chaletWallMats.length]);wall.scale.set(8*scale,4.6*scale,6.2*scale);wall.position.y=2.3*scale;chalet.add(wall);
        const roof=new THREE.Mesh(roofGeo,chaletRoofMats[(i+1)%chaletRoofMats.length]);roof.scale.set(6.1*scale,3.4*scale,4.9*scale);roof.position.y=6.1*scale;roof.rotation.y=Math.PI/4;chalet.add(roof);
        const snowCap=new THREE.Mesh(roofGeo,snowRoofMat);snowCap.scale.set(6.18*scale,3.38*scale,4.96*scale);snowCap.position.y=6.22*scale;snowCap.rotation.y=Math.PI/4;chalet.add(snowCap);
        for(const wx of [-2.25,2.25]){
          const win=new THREE.Mesh(windowGeo,windowMat);win.position.set(wx*scale,2.8*scale,3.14*scale);chalet.add(win);
          const frame=new THREE.Mesh(beamGeo,timberMat);frame.scale.set(.7,1,1);frame.position.set(wx*scale,2.8*scale,3.19*scale);chalet.add(frame);
        }
        const door=new THREE.Mesh(new THREE.BoxGeometry(1.05*scale,2.1*scale,.08),timberMat);door.position.set(0,1.05*scale,3.16*scale);chalet.add(door);
        const chimney=new THREE.Mesh(new THREE.BoxGeometry(.8*scale,2.1*scale,.8*scale),chaletWallMats[2]);chimney.position.set(2.5*scale,7.2*scale,-.8*scale);chalet.add(chimney);
        snowRushGroup.add(chalet);
      }
    }

    const peakMats=[0x9ab8cc,0x7699b2,0xc2d9e8].map(color=>mat(color,1));
    for(let i=0;i<12;i++){
      const side=i%2?1:-1,z=8-i*26,x=snowRushCurveX(z)+side*(34+(i%4)*7);
      const peak=new THREE.Mesh(new THREE.ConeGeometry(10+(i%3)*2,20+(i%4)*4,5),peakMats[i%3]);
      peak.position.set(x,8,z);peak.rotation.z=(i%3-1)*.08;snowRushGroup.add(peak);
    }
    // Layered snow-covered ridges and sparse alpine firs create depth around the course.
    const ridgeMats=[0x6f91a8,0x91b0c2,0xc2d7df].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
    for(let i=0;i<10;i++){
      const side=i%2?1:-1,z=4-i*32,x=snowRushCurveX(z)+side*(23+(i%4)*3);
      const ridge=new THREE.Mesh(new THREE.DodecahedronGeometry(5+(i%3)*1.8,1),ridgeMats[i%3]);
      ridge.position.set(x,1.2,z);ridge.scale.set(1.5,.72,2.4);snowRushGroup.add(ridge);
      const cap=new THREE.Mesh(new THREE.ConeGeometry(3.1+(i%2),3.8,5),ridgeMats[2]);cap.position.set(x,4.3,z-.25);cap.scale.set(1.2,.7,1.4);snowRushGroup.add(cap);
    }
    const snowPine=[0x15584f,0x287c70,0x3b8c80].map(color=>mat(color,1)),farTrunk=mat(0x62452f,1);
    for(let i=0;i<10;i++){
      const z=2-i*34,side=i%2?1:-1,x=snowRushCurveX(z)+side*(28+(i%3)*3);
      const trunkMesh=new THREE.Mesh(new THREE.CylinderGeometry(.16,.22,1.8,6),farTrunk);trunkMesh.position.set(x,.1,z);snowRushGroup.add(trunkMesh);
      const crown=new THREE.Mesh(new THREE.ConeGeometry(1.25,3.6,7),snowPine[i%3]);crown.position.set(x,2.1,z);snowRushGroup.add(crown);
    }
    // Continuous road: icy snow gradually blends into a bright rainbow skyway.
    const segmentLength=16.3,roadGeo=new THREE.BoxGeometry(19,.75,segmentLength),bankGeo=new THREE.BoxGeometry(.45,.55,segmentLength),glowGeo=new THREE.BoxGeometry(.09,.08,segmentLength);
    const grooveMat=new THREE.MeshStandardMaterial({color:0xb6d3df,roughness:.34,metalness:.08}),shoulderMat=new THREE.MeshStandardMaterial({color:0xd8e8ed,roughness:1});
    const grooveGeo=new THREE.BoxGeometry(.11,.018,segmentLength),shoulderGeo=new THREE.BoxGeometry(2.4,.22,segmentLength);
    const centerDashGeo=new THREE.BoxGeometry(.2,.035,5.2),centerDashMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.38,emissive:0x9ac8d8,emissiveIntensity:.18});
    const markerPoleGeo=new THREE.CylinderGeometry(.055,.075,2.5,6),markerFlagGeo=new THREE.BoxGeometry(.62,.42,.06);
    const markerPoleMat=new THREE.MeshStandardMaterial({color:0xeffaff,metalness:.25,roughness:.35});
    const markerFlagMats=[0xff5c75,0xffd45c,0x44d9c5,0x6f8cff].map(color=>new THREE.MeshStandardMaterial({color,roughness:.48,emissive:color,emissiveIntensity:.16,side:THREE.DoubleSide}));
    for(let z=14;z>-632;z-=16){
      const x=snowRushCurveX(z),isRainbow=false;
      if(!isRainbow){
        const section=new THREE.Mesh(roadGeo,snow);section.position.set(x,-.42,z-8);snowRushGroup.add(section);
        for(const side of [-1,1]){
          const bank=new THREE.Mesh(bankGeo,ice);bank.position.set(x+side*9.25,-.12,z-8);snowRushGroup.add(bank);
          const glow=new THREE.Mesh(glowGeo,edge);glow.position.set(x+side*9.02,.12,z-8);snowRushGroup.add(glow);
          const shoulder=new THREE.Mesh(shoulderGeo,shoulderMat);shoulder.position.set(x+side*10.45,-.66,z-8);snowRushGroup.add(shoulder);
        }
        for(const offset of [-2.2,2.2]){const groove=new THREE.Mesh(grooveGeo,grooveMat);groove.position.set(x+offset,-.035,z-8);snowRushGroup.add(groove);}
        if(Math.abs(z%32)<16){
          const dash=new THREE.Mesh(centerDashGeo,centerDashMat);dash.position.set(x,-.018,z-8);snowRushGroup.add(dash);
        }
        if(Math.abs(z%64)<16){
          for(const side of [-1,1]){
            const pole=new THREE.Mesh(markerPoleGeo,markerPoleMat);pole.position.set(x+side*10.8,.65,z-8);snowRushGroup.add(pole);
            const flag=new THREE.Mesh(markerFlagGeo,markerFlagMats[Math.abs(Math.round(z/64))%markerFlagMats.length]);flag.position.set(x+side*10.8,.95,z-8);flag.rotation.y=side*.12;snowRushGroup.add(flag);
          }
        }
      }else{
        for(let stripe=0;stripe<7;stripe++){const band=new THREE.Mesh(rainbowStripeGeo,rainbowMats[stripe]);band.position.set(x-9.5+(stripe+.5)*(19/7),-.39,z-8);snowRushGroup.add(band);}
        for(const side of [-1,1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.32,.72,segmentLength),new THREE.MeshStandardMaterial({color:0xf4fbff,metalness:.55,roughness:.2,emissive:0x62dfff,emissiveIntensity:.6}));rail.position.set(x+side*9.35,-.02,z-8);snowRushGroup.add(rail);}
      }
    }
    const trunk=mat(0x62452f,1),pine=[0x1c655b,0x287c70,0x3b8c80].map(c=>mat(c,1)),rock=mat(0x73899a,.95);
    const crystalMat=new THREE.MeshStandardMaterial({color:0x8af5ff,metalness:.22,roughness:.24,emissive:0x087fba,emissiveIntensity:.55});
    const crystalCoreMat=new THREE.MeshStandardMaterial({color:0xf0ffff,metalness:.2,roughness:.28,emissive:0x52dfff,emissiveIntensity:.65});
    for(let i=0;i<46;i++){
      const z=7-i*8.8,center=snowRushCurveX(z);
      // Occasional roadside trees and rocks leave the racing line open.
      if(i%3===0){
        for(const side of [-1,1]){
          const x=center+side*(14.5+(i%4)*1.8);
          if(i%6===0){
            const t=new THREE.Mesh(new THREE.CylinderGeometry(.16,.25,2.2,6),trunk);t.position.set(x,.15,z);snowRushGroup.add(t);
            const crown=new THREE.Mesh(new THREE.ConeGeometry(1.15,3.8,7),pine[i%3]);crown.position.set(x,2.45,z);snowRushGroup.add(crown);
          }else{
            const b=new THREE.Mesh(new THREE.DodecahedronGeometry(.85,0),rock);b.position.set(x,.25,z);snowRushGroup.add(b);
          }
        }
      }
      // Fewer, well-spaced obstacles on the actual slope.
      if(i%4===0){
        const lane=[-5.8,-2.9,0,2.9,5.8][(i*3)%5],obstacleX=center+lane,obstacleZ=z-3.8;
        if(i%8===0){
          const rockMesh=new THREE.Mesh(new THREE.DodecahedronGeometry(.72,0),rock);rockMesh.position.set(obstacleX,.16,obstacleZ);rockMesh.scale.set(1.15,.8,1);snowRushGroup.add(rockMesh);
          snowRushObstacles.push({z:obstacleZ,lane,radius:1.2});
        }else{
          const tree=new THREE.Group();const stem=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,1.2,6),trunk);stem.position.y=.6;tree.add(stem);
          const crown=new THREE.Mesh(new THREE.ConeGeometry(.68,1.95,7),pine[i%3]);crown.position.y=1.85;tree.add(crown);tree.position.set(obstacleX,0,obstacleZ);snowRushGroup.add(tree);
          snowRushObstacles.push({z:obstacleZ,lane,radius:1.0});
        }
      }
      if(i%2===1){
        const crystal=new THREE.Group();crystal.position.set(center+[-4.8,0,4.8][i%3],1.05,z-6.2);
        const main=new THREE.Mesh(new THREE.OctahedronGeometry(.48,0),crystalMat);main.scale.set(.78,1.65,.78);crystal.add(main);
        const shardA=new THREE.Mesh(new THREE.OctahedronGeometry(.28,0),crystalCoreMat);shardA.position.set(-.31,-.08,.12);shardA.scale.set(.72,1.7,.72);shardA.rotation.z=-.22;crystal.add(shardA);
        const shardB=new THREE.Mesh(new THREE.OctahedronGeometry(.24,0),crystalMat);shardB.position.set(.3,-.12,-.1);shardB.scale.set(.72,1.85,.72);shardB.rotation.z=.2;crystal.add(shardB);
        
        snowRushGroup.add(crystal);snowRushCoins.push({mesh:crystal,collected:false});
      }
    }
    // Turbo strips and jump ramps on the downhill course.
    snowRushBoostPads=[];snowRushRamps=[];
    const boostMats=[0x35f5ff,0xff48b8,0xffdf38].map(color=>new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.7,metalness:.35,roughness:.22}));
    const rampMat=new THREE.MeshStandardMaterial({color:0xf3fbff,roughness:.45});
    const railMat=new THREE.MeshStandardMaterial({color:0x38dff5,emissive:0x12b9e2,emissiveIntensity:1.3});
    for(const distance of [72,164,258,354,452,548]){
      const rampZ=12-distance,center=snowRushCurveX(rampZ),padZ=rampZ+9;
      const pad=new THREE.Group();pad.position.set(snowRushCurveX(padZ),.08,padZ);
      for(let lane=-1;lane<=1;lane++){
        const strip=new THREE.Mesh(new THREE.BoxGeometry(2.45,.09,4.2),boostMats[(lane+1+Math.round(distance/90))%3]);strip.position.x=lane*2.8;pad.add(strip);
        const arrow=new THREE.Mesh(new THREE.ConeGeometry(.34,.72,3),boostMats[(lane+1+Math.round(distance/90))%3]);arrow.rotation.x=-Math.PI/2;arrow.position.set(lane*2.8,.13,-.45);pad.add(arrow);
      }
      snowRushGroup.add(pad);snowRushBoostPads.push({z:padZ,used:false});
      const ramp=new THREE.Mesh(new THREE.BoxGeometry(11,.55,7),rampMat);ramp.position.set(center,.15,rampZ);ramp.rotation.x=.28;snowRushGroup.add(ramp);
      for(const side of [-1,1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.16,.8,7),railMat);rail.position.set(center+side*5.35,.48,rampZ);rail.rotation.x=.28;snowRushGroup.add(rail);}
      snowRushRamps.push({z:rampZ,used:false});
    }
    // Detailed sporty sled with curved twin skis and a clearly seated rider.
    snowRushSled=new THREE.Group();snowRushGroup.add(snowRushSled);
    const sledRed=new THREE.MeshStandardMaterial({color:0xd9274d,metalness:.48,roughness:.24}),sledDark=new THREE.MeshStandardMaterial({color:0x18283b,metalness:.32,roughness:.4}),sledMetal=new THREE.MeshStandardMaterial({color:0xe5f8ff,metalness:.88,roughness:.16}),trim=new THREE.MeshStandardMaterial({color:0x43eaff,metalness:.55,roughness:.22,emissive:0x087d9b,emissiveIntensity:.65}),jacket=new THREE.MeshStandardMaterial({color:0x176bd0,roughness:.68}),pants=new THREE.MeshStandardMaterial({color:0x202c43,roughness:.8}),skin=new THREE.MeshStandardMaterial({color:0xe6b48e,roughness:.8}),helmet=new THREE.MeshStandardMaterial({color:0xffd12f,metalness:.4,roughness:.2}),boot=new THREE.MeshStandardMaterial({color:0x111c2c,roughness:.7});
    const deck=new THREE.Mesh(new THREE.BoxGeometry(1.42,.2,2.5),sledRed);deck.position.set(0,.48,.05);snowRushSled.add(deck);
    const nose=new THREE.Mesh(new THREE.ConeGeometry(.72,.95,4),sledRed);nose.rotation.x=-Math.PI/2;nose.position.set(0,.5,-1.48);snowRushSled.add(nose);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(1.28,.22,.38),sledDark);tail.position.set(0,.46,1.28);snowRushSled.add(tail);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.92,.2,.92),sledDark);seat.position.set(0,.72,.43);snowRushSled.add(seat);
    const backrest=new THREE.Mesh(new THREE.BoxGeometry(.86,.72,.16),sledRed);backrest.position.set(0,1.02,.91);backrest.rotation.x=-.12;snowRushSled.add(backrest);
    for(const side of [-1,1]){
      const pts=[new THREE.Vector3(side*.54,.24,1.5),new THREE.Vector3(side*.54,.2,1.05),new THREE.Vector3(side*.54,.18,-.75),new THREE.Vector3(side*.54,.25,-1.45),new THREE.Vector3(side*.54,.48,-1.7)];
      const ski=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.075,8,false),sledMetal);snowRushSled.add(ski);
      const runnerLine=new THREE.Mesh(new THREE.BoxGeometry(.045,.035,2.25),trim);runnerLine.position.set(side*.54,.31,-.05);snowRushSled.add(runnerLine);
      const footrest=new THREE.Mesh(new THREE.BoxGeometry(.28,.1,.55),sledDark);footrest.position.set(side*.38,.42,-.15);snowRushSled.add(footrest);
    }
    const frontBar=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,1.08,10),sledDark);frontBar.rotation.z=Math.PI/2;frontBar.position.set(0,1.03,-.82);snowRushSled.add(frontBar);
    for(const side of [-1,1]){const grip=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.22,10),trim);grip.rotation.z=Math.PI/2;grip.position.set(side*.56,1.03,-.82);snowRushSled.add(grip);}
    // Seated posture: hips low, thighs forward, knees bent, boots on rests.
    const hips=new THREE.Mesh(new THREE.SphereGeometry(.31,12,10),pants);hips.scale.set(1,.72,1.05);hips.position.set(0,.91,.43);snowRushSled.add(hips);
    const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.29,.48,5,10),jacket);torso.position.set(0,1.32,.05);torso.rotation.x=-.48;snowRushSled.add(torso);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.235,14,12),skin);head.position.set(0,1.79,-.27);snowRushSled.add(head);
    const helmetShell=new THREE.Mesh(new THREE.SphereGeometry(.29,14,10),helmet);helmetShell.scale.set(1,.76,1.08);helmetShell.position.set(0,1.91,-.28);snowRushSled.add(helmetShell);
    const visor=new THREE.Mesh(new THREE.BoxGeometry(.39,.105,.12),sledDark);visor.position.set(0,1.88,-.52);snowRushSled.add(visor);
    const visorGlow=new THREE.Mesh(new THREE.BoxGeometry(.32,.025,.035),trim);visorGlow.position.set(0,1.91,-.59);snowRushSled.add(visorGlow);
    for(const side of [-1,1]){
      const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(.16,.38,4,8),pants);thigh.position.set(side*.2,.78,-.03);thigh.rotation.x=-1.08;thigh.rotation.z=side*.12;snowRushSled.add(thigh);
      const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.3,4,8),pants);shin.position.set(side*.22,.54,-.49);shin.rotation.x=-.28;snowRushSled.add(shin);
      const shoe=new THREE.Mesh(new THREE.BoxGeometry(.24,.16,.38),boot);shoe.position.set(side*.23,.43,-.72);snowRushSled.add(shoe);
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.095,.42,4,8),jacket);arm.position.set(side*.32,1.12,-.47);arm.rotation.x=-.78;arm.rotation.z=side*.38;snowRushSled.add(arm);
      const glove=new THREE.Mesh(new THREE.SphereGeometry(.105,10,8),sledDark);glove.position.set(side*.52,1.02,-.78);snowRushSled.add(glove);
    }
    const archMat=mat(0x5ce4f4,.25),finish=new THREE.Group();finish.position.set(snowRushCurveX(-610),0,-610);snowRushGroup.add(finish);
    for(const side of [-1,1]){const post=new THREE.Mesh(new THREE.CylinderGeometry(.14,.18,5,8),archMat);post.position.set(side*7.5,2.5,0);finish.add(post);}
    const beam=new THREE.Mesh(new THREE.BoxGeometry(15.2,.3,.35),archMat);beam.position.y=5;finish.add(beam);
  }
  function updateSnowRush(dt){
    const now=performance.now(),boosted=now<snowRushBoostUntil;
    const targetSpeed=boosted?47:39;
    snowRushSpeed+=(targetSpeed-snowRushSpeed)*(1-Math.exp(-(boosted?5.5:2.8)*dt));
    const steer=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
    snowRushSteerVelocity+=(steer*25-snowRushSteerVelocity*5.2)*dt;
    snowRushSteerVelocity=clamp(snowRushSteerVelocity,-12,12);
    snowRushLateral=clamp(snowRushLateral+snowRushSteerVelocity*dt,-7.35,7.35);
    snowRushDistance+=snowRushSpeed*dt;
    const z=12-snowRushDistance,center=snowRushCurveX(z);
    const jumpHeight=snowRushJumping?Math.max(0,Math.sin(Math.PI*Math.min(1,(now-snowRushJumpStart)/980))*4.8):0;
    snowRushSled.position.set(center+snowRushLateral,.12+jumpHeight,z);
    snowRushSled.rotation.y=-snowRushSteerVelocity*.018;snowRushSled.rotation.z=clamp(-snowRushSteerVelocity*.018,-.22,.22);
    if(keys[" "]&&snowRushJumpArmed&&!snowRushJumping){snowRushJumping=true;snowRushJumpArmed=false;snowRushJumpStart=now;playJumpSound();}
    if(!keys[" "])snowRushJumpArmed=true;
    if(snowRushJumping&&now-snowRushJumpStart>=980)snowRushJumping=false;
    for(const pad of snowRushBoostPads){if(!pad.used&&Math.abs(z-pad.z)<2.1&&Math.abs(snowRushLateral)<6.4){pad.used=true;snowRushBoostUntil=now+2600;snowRushSpeed=Math.min(47,snowRushSpeed+11);playBoostSound();say("TURBO! Vollgas!");}}
    for(const ramp of snowRushRamps){if(!ramp.used&&Math.abs(z-ramp.z)<2.4){ramp.used=true;snowRushJumping=true;snowRushJumpStart=now;playJumpSound();say("SCHANZENSPRUNG!");}}
    for(const coin of snowRushCoins){if(coin.collected)continue;coin.mesh.rotation.y+=dt*3;if(Math.abs(z-coin.mesh.position.z)<1.25&&Math.abs(snowRushSled.position.x-coin.mesh.position.x)<1.15){coin.collected=true;coin.mesh.visible=false;wallet++;score++;saveWallet();updateShopUI();tone(720,1120,.16,"sine",.13);}}
    for(const obstacle of snowRushObstacles){if(Math.abs(z-obstacle.z)<1.25&&Math.abs(snowRushLateral-obstacle.lane)<obstacle.radius+.55&&snowRushSled.position.y<1.05){say("GESTÜRZT! Weiche Bäumen und Felsen aus.");finishFall();return;}}
    heightValue.textContent=Math.floor(snowRushDistance)+" m";gemValue.textContent=String(score);levelValue.textContent=Math.min(100,Math.floor(snowRushDistance/6.1))+"%";timerValue.textContent=((now-runStartTime)/1000).toFixed(2)+" s";
    if(snowRushDistance>=620){running=false;won=true;timerEndTime=now;playWinSound();const result=(timerEndTime-runStartTime)/1000,record=!snowRushBest||result<snowRushBest;if(record){snowRushBest=result;try{localStorage.setItem("skybound-snow-best",String(snowRushBest));}catch(_){}}$("overlay-title").textContent=record?"NEUER SNOW-RUSH-REKORD!":"SNOW RUSH GESCHAFFT!";$("overlay-copy").textContent="Deine Zeit: "+result.toFixed(2)+" Sekunden. Bestzeit: "+snowRushBest.toFixed(2)+" Sekunden. Münzen: "+score+".";startButton.textContent="NOCHMAL FAHREN ↗";overlay.hidden=false;say(record?"Neue Snow-Rush-Bestzeit!":"Bergab geschafft!");}
  }
  function raceCurveX(z){const p=Math.max(0,(-z-24)/800),c=[Math.sin(p*Math.PI*5.2)*8.5+Math.sin(p*Math.PI*10.4)*2.2+Math.sin(p*Math.PI*2.7)*3.2+Math.sin(p*Math.PI*7.8)*1.2,Math.sin(p*Math.PI*3.8)*11+Math.sin(p*Math.PI*8.6)*3.2+Math.sin(p*Math.PI*1.9)*2,Math.sin(p*Math.PI*6.8)*6.5+Math.sin(p*Math.PI*13.6)*2.8+Math.sin(p*Math.PI*2.2)*4];return c[raceTrackIndex%3];}
  function buildCarRace(){
    if(raceGroup){scene.remove(raceGroup);raceGroup=null;}
    raceGroup=new THREE.Group();scene.add(raceGroup);raceObstacles=[];raceCoins=[];raceGhost=null;
    const desert=raceTrackIndex===1,coastal=raceTrackIndex===2;
    const asphalt=mat(desert?0x55483c:coastal?0x344b55:0x252e3b,.95),edge=mat(desert?0xf4b45d:coastal?0x48d5df:0x31d9e8,.35),white=mat(0xeaf2f5,.5),gold=mat(desert?0xffd17a:coastal?0xffe2a0:0xffcf68,.35),roadColors=(desert?[0x51473e,0x625448,0x574b40,0x6a5a49]:coastal?[0x354c58,0x405d68,0x304651,0x49636c]:[0x202b3b,0x29364a,0x252d42,0x30364c]).map(c=>mat(c,.85)),laneGlow=new THREE.MeshStandardMaterial({color:desert?0xffe0a0:coastal?0x9afaff:0x8cf7ff,emissive:desert?0xc87822:coastal?0x1a9eb5:0x19a9c5,emissiveIntensity:.85}),groundRace=mat(desert?0xc69a5a:coastal?0x247d91:0x172b32,1);
    const raceGround=new THREE.Mesh(new THREE.PlaneGeometry(260,920),groundRace);raceGround.rotation.x=-Math.PI/2;raceGround.position.set(0,-.57,-398);raceGroup.add(raceGround);
    for(let z=10;z>-815;z-=4){
      const x=raceCurveX(z),road=new THREE.Mesh(new THREE.BoxGeometry(21,.45,4.2),roadColors[Math.floor(Math.abs(z/2))%roadColors.length]);road.position.set(x,-.3,z-1);raceGroup.add(road);
      for(const side of [-1,1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.3,.2,4.2),edge);rail.position.set(x+side*10.45,.02,z-1);raceGroup.add(rail);const neon=new THREE.Mesh(new THREE.BoxGeometry(.12,.035,4.2),side===-1?mat(0xff3caa,.3):mat(0xffd52a,.3));neon.position.set(x+side*10.12,.045,z-1);raceGroup.add(neon);}
      if(Math.round(z/2)%3===0){const stripe=new THREE.Mesh(new THREE.BoxGeometry(.13,.028,1.05),white);stripe.position.set(x,0,z-1);raceGroup.add(stripe);}
      for(const lane of [-1,1]){const mark=new THREE.Mesh(new THREE.BoxGeometry(.1,.025,4.15),laneGlow);mark.position.set(x+lane*4.25,.008,z-1);raceGroup.add(mark);}
    }
    raceBoostPads=[];
    const padMats=[0x35f5ff,0xff3ca6,0xffdf38].map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.8,metalness:.35,roughness:.22}));
    for(let i=0;i<18;i++){const z=-28-i*43,x=raceCurveX(z);const group=new THREE.Group();group.position.set(x,.02,z);for(let lane=-1;lane<=1;lane++){const pad=new THREE.Mesh(new THREE.BoxGeometry(2.15,.09,3.1),padMats[(i+lane+1)%padMats.length]);pad.position.x=lane*2.35;group.add(pad);const arrow=new THREE.Mesh(new THREE.ConeGeometry(.32,.65,3),padMats[(i+lane+1)%padMats.length]);arrow.rotation.x=-Math.PI/2;arrow.position.set(lane*2.35,.14,0);group.add(arrow);}raceGroup.add(group);raceBoostPads.push({x,z,used:false});}
    const treeTrunk=mat(desert?0x8d6138:coastal?0x815334:0x60452f,1),treeLeaf=(desert?[0x397d49,0x55944d,0x6a9d4e]:coastal?[0x168b69,0x20a77a,0x2a956e]:[0x247d68,0x36a17d,0x438b72]).map(c=>mat(c,1));
    for(let i=0;i<50;i++){const z=5-i*16,x=raceCurveX(z-4);for(const side of [-1,1]){
      const treeX=x+side*(13+(i%2)*.25);raceObstacles.push({x:treeX,z:z-4,radius:1.0});
      if(desert){
        const cactus=new THREE.Mesh(new THREE.CylinderGeometry(.28,.36,2.5,8),mat(0x43834b,1));cactus.position.set(treeX,1.25,z-4);raceGroup.add(cactus);
        for(const armSide of [-1,1]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,.9,7),mat(0x43834b,1));arm.position.set(treeX+armSide*.34,1.65,z-4);arm.rotation.z=armSide*.48;raceGroup.add(arm);}
        const boulder=new THREE.Mesh(new THREE.DodecahedronGeometry(.85,0),mat(0x98724d,1));boulder.position.set(treeX+side*.9,.35,z-6);boulder.scale.set(1.4,.65,1);raceGroup.add(boulder);
      }else if(coastal){
        const palm=new THREE.Mesh(new THREE.CylinderGeometry(.16,.28,4.1,8),treeTrunk);palm.position.set(treeX,2,z-4);palm.rotation.z=side*.12;raceGroup.add(palm);
        for(let leaf=0;leaf<6;leaf++){const frond=new THREE.Mesh(new THREE.ConeGeometry(.32,2.5,6),treeLeaf[(leaf+i)%3]);frond.position.set(treeX+Math.cos(leaf*Math.PI/3)*.9,4.05,z-4+Math.sin(leaf*Math.PI/3)*.9);frond.rotation.z=Math.PI/2-Math.cos(leaf*Math.PI/3)*.8;frond.rotation.x=Math.sin(leaf*Math.PI/3)*.8;raceGroup.add(frond);}
      }else{
        const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.24,.3,2.1,6),treeTrunk);trunk.position.set(treeX,1,z-4);raceGroup.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(1.15,3.1,7),treeLeaf[i%3]);crown.position.set(treeX,2.9,z-4);raceGroup.add(crown);
      }
      if(!desert){const lampX=raceCurveX(z-7)+side*11.2,lampPole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.08,3.2,6),mat(coastal?0x526c76:0x263e50,.7));lampPole.position.set(lampX,1.6,z-7);raceGroup.add(lampPole);const bulb=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),new THREE.MeshStandardMaterial({color:coastal?0xffedbd:0x9af8ff,emissive:coastal?0xffa94d:0x27cfff,emissiveIntensity:2.1}));bulb.position.set(lampX,3.25,z-7);raceGroup.add(bulb);}
    }}
    if(desert||coastal){
      const sideMat=mat(desert?0xb9854c:0x16839a,1);
      for(const side of [-1,1]){const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(100,900),sideMat);backdrop.rotation.x=-Math.PI/2;backdrop.position.set(side*67,-.52,-398);raceGroup.add(backdrop);}
      if(desert){for(let i=0;i<22;i++){const z=-12-i*38;for(const side of [-1,1]){const mesa=new THREE.Mesh(new THREE.ConeGeometry(8+(i%3)*3,13+(i%4)*4,5),mat(i%2?0xa96f43:0xc28b57,1));mesa.position.set(side*(32+(i%4)*5),5,z);raceGroup.add(mesa);}}}
    }
    for(let i=0;i<16;i++){const z=-18-i*50,x=raceCurveX(z),arch=new THREE.Group();arch.position.set(x,0,z);for(const side of [-1,1]){const pillar=new THREE.Mesh(new THREE.BoxGeometry(.3,5,.3),gold);pillar.position.set(side*8,2.5,0);arch.add(pillar);}const top=new THREE.Mesh(new THREE.BoxGeometry(16.3,.28,.35),edge);top.position.y=5;arch.add(top);raceGroup.add(arch);}
    const start=new THREE.Mesh(new THREE.BoxGeometry(17,.18,.7),gold);start.position.set(0,.12,5);raceGroup.add(start);
    const finish=new THREE.Group();finish.position.set(raceCurveX(-800),0,-800);raceGroup.add(finish);
    const finishColors=[0xff3b8d,0x35eaff,0xffd52a,0x8d5bff];
    for(const side of [-1,1]){
      const postMat=new THREE.MeshStandardMaterial({color:finishColors[side===-1?0:1],emissive:finishColors[side===-1?0:1],emissiveIntensity:1.15,metalness:.45,roughness:.22});
      const post=new THREE.Mesh(new THREE.BoxGeometry(.48,5.4,.48),postMat);post.position.set(side*7,2.7,0);finish.add(post);
      const orb=new THREE.Mesh(new THREE.SphereGeometry(.62,16,12),new THREE.MeshStandardMaterial({color:finishColors[side===-1?2:3],emissive:finishColors[side===-1?2:3],emissiveIntensity:1.8}));
      orb.position.set(side*7,5.7,0);finish.add(orb);
      const sideRing=new THREE.Mesh(new THREE.TorusGeometry(.82,.09,8,24),postMat);sideRing.position.set(side*7,3.9,0);finish.add(sideRing);
    }
    const beamMat=new THREE.MeshStandardMaterial({color:0xffd52a,emissive:0xff8c18,emissiveIntensity:1.5,metalness:.55,roughness:.2});
    const beam=new THREE.Mesh(new THREE.BoxGeometry(14.8,.48,.55),beamMat);beam.position.y=5.25;finish.add(beam);
    const signBack=new THREE.Mesh(new THREE.BoxGeometry(8.8,2.15,.38),new THREE.MeshStandardMaterial({color:0x101b35,emissive:0x07142b,emissiveIntensity:.8,metalness:.35,roughness:.3}));
    signBack.position.set(0,4.25,.42);finish.add(signBack);
    const signCanvas=document.createElement("canvas");signCanvas.width=1024;signCanvas.height=256;
    const signCtx=signCanvas.getContext("2d");signCtx.fillStyle="#101b35";signCtx.fillRect(0,0,1024,256);
    signCtx.strokeStyle="#35eaff";signCtx.lineWidth=18;signCtx.strokeRect(12,12,1000,232);
    signCtx.font="900 164px Arial";signCtx.textAlign="center";signCtx.textBaseline="middle";
    signCtx.shadowColor="#ffcf35";signCtx.shadowBlur=28;signCtx.fillStyle="#ffffff";signCtx.fillText("ZIEL",512,132);
    const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(8.45,1.8),new THREE.MeshBasicMaterial({map:signTexture,side:THREE.DoubleSide}));
    sign.position.set(0,4.25,.63);finish.add(sign);
    const crown=new THREE.Mesh(new THREE.TorusGeometry(2.15,.16,10,40),new THREE.MeshStandardMaterial({color:0x43f5ff,emissive:0x13cfff,emissiveIntensity:2}));
    crown.position.set(0,6.35,0);finish.add(crown);
    const finishLine=new THREE.Group();finishLine.position.set(0,.13,1.2);finish.add(finishLine);
    for(let i=0;i<14;i++){const tile=new THREE.Mesh(new THREE.BoxGeometry(1,.08,.65),mat(i%2===0?0xffffff:0x202633,.65));tile.position.set(-6.5+i,0,0);finishLine.add(tile);}
    for(let i=0;i<7;i++){const sparkle=new THREE.Mesh(new THREE.OctahedronGeometry(.22),new THREE.MeshStandardMaterial({color:finishColors[i%4],emissive:finishColors[i%4],emissiveIntensity:1.8}));sparkle.position.set(-5.5+i*1.8,6.6+(i%2)*.45,.15);finish.add(sparkle);}
    raceCar=new THREE.Group();raceGroup.add(raceCar);
    const carColors=[0xff3b18,0x16c9ff,0xffd52a,0x9b5cff,0x39d98a,0xf5f5f5];
    const bodyMat=new THREE.MeshStandardMaterial({color:carColors[raceCarIndex%6],metalness:.58,roughness:.2,emissive:carColors[raceCarIndex%6],emissiveIntensity:.12}),glass=new THREE.MeshStandardMaterial({color:0x27dfff,metalness:.48,roughness:.12,emissive:0x087b9c,emissiveIntensity:.35}),rubber=mat(0x10131b,.9),rim=new THREE.MeshStandardMaterial({color:0xffd52a,metalness:.72,roughness:.2,emissive:0x664400,emissiveIntensity:.25}),lamp=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0x9ceeff,emissiveIntensity:2.2});
    const body=new THREE.Mesh(new THREE.BoxGeometry(2.05,.62,3.5),bodyMat);body.position.y=.72;raceCar.add(body);
    const hood=new THREE.Mesh(new THREE.BoxGeometry(1.85,.22,1.05),bodyMat);hood.position.set(0,1.08,-1.08);raceCar.add(hood);
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.48,.78,1.55),glass);cabin.position.set(0,1.28,.22);raceCar.add(cabin);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(1.35,.12,1.25),bodyMat);roof.position.set(0,1.7,.25);raceCar.add(roof);
    const stripeMat=new THREE.MeshStandardMaterial({color:0xffe52b,metalness:.35,roughness:.25,emissive:0x665500,emissiveIntensity:.45});
    for(const x of [-.48,.48]){const stripe=new THREE.Mesh(new THREE.BoxGeometry(.2,.035,2.9),stripeMat);stripe.position.set(x,1.045,-.08);raceCar.add(stripe);}
    const spoiler=new THREE.Mesh(new THREE.BoxGeometry(2.15,.13,.32),stripeMat);spoiler.position.set(0,1.55,1.72);raceCar.add(spoiler);
    const underglow=new THREE.PointLight(0x00dfff,3.2,7);underglow.position.set(0,.18,0);raceCar.add(underglow);
    for(const x of [-1,1])for(const z of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.28,16),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x*1.03,.48,z*1.12);raceCar.add(wheel);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.3,12),rim);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);raceCar.add(hub);}
    for(const x of [-.67,.67]){const head=new THREE.Mesh(new THREE.BoxGeometry(.34,.16,.08),lamp);head.position.set(x,.86,-1.79);raceCar.add(head);}
    for(let i=0;i<30;i++){const z=-22-i*25,x=raceCurveX(z)+(i%2?4.2:-4.2),coin=new THREE.Mesh(new THREE.TorusGeometry(.42,.13,7,16),new THREE.MeshStandardMaterial({color:0xffd64a,metalness:.7,roughness:.18,emissive:0x996000,emissiveIntensity:.8}));coin.position.set(x,1.15,z);coin.rotation.x=Math.PI/2;raceGroup.add(coin);raceCoins.push({mesh:coin,collected:false});}
    if(Array.isArray(raceGhostData)&&raceGhostData.length>1){raceGhost=raceCar.clone(true);raceGhost.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.28;o.material.depthWrite=false;}});raceGroup.add(raceGhost);}
  }
  function changeRaceTrack(){raceTrackIndex=(raceTrackIndex+1)%3;buildCarRace();say("Strecke: "+["Neon City","Desert Canyon","Coastal GP"][raceTrackIndex]);}
  function buyRaceCar(){if(raceCarIndex>=5){say("Du hast bereits alle 6 Autos freigeschaltet!");return;}if(wallet<8){say("Du brauchst 8 Kristalle für das nächste Auto.");return;}wallet-=8;saveWallet();updateShopUI();raceCarIndex++;try{localStorage.setItem("skybound-car-index",String(raceCarIndex));}catch(_){}buildCarRace();say("Auto "+(raceCarIndex+1)+" von 6 freigeschaltet!");updateRaceControls();}
  function updateRaceControls(){const visible=gameMode==="car";$("race-actions").hidden=!visible;$("race-track-button").textContent="STRECKE WECHSELN · "+["NEON CITY","DESERT CANYON","COASTAL GP"][raceTrackIndex];$("race-buy-car-button").textContent=raceCarIndex>=5?"ALLE AUTOS FREIGESCHALTET":"AUTO FREISCHALTEN · 8 KRISTALLE";$("race-buy-car-button").disabled=raceCarIndex>=5||wallet<8;}
  function updateCarRace(dt){
    const steer=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
    raceSteer+=(steer-raceSteer)*(1-Math.exp(-19*dt));
    if(steer!==0&&raceSpeed>30)raceDrift=Math.min(100,raceDrift+dt*25);else raceDrift=Math.max(0,raceDrift-dt*38);if(raceDrift>=100){raceDrift=0;wallet++;saveWallet();updateShopUI();updateRaceControls();say("DRIFT-BONUS! +1 Kristall");}
    raceSampleClock+=dt;
    const nitroActive=keys[" "]&&raceNitro>0;
    if(nitroActive){
      raceNitro=Math.max(0,raceNitro-dt*38);
      raceSpeed=Math.min(78,raceSpeed+dt*58);
    }else{
      raceNitro=Math.min(100,raceNitro+dt*17);
      raceSpeed=Math.min(46,raceSpeed+dt*24);
    }
    const boosted=performance.now()<boostUntil;
    const previousZ=-raceDistance,previousCenter=raceCurveX(previousZ);
    raceDistance+=raceSpeed*dt;
    if(raceSampleClock>.14){raceRunSamples.push([Math.round(raceDistance*10)/10,Math.round(raceLateral*100)/100]);raceSampleClock=0;}
    setEngineSound(true,raceSpeed);
    const z=-raceDistance,x=raceCurveX(z);
    const steeringPower=(boosted?1.65:1)*(nitroActive?1.18:1);
    // Keep the car's world position independent from the road curve: it must steer through bends.
    raceLateral=clamp(raceLateral+(previousCenter-x)+raceSteer*dt*(7+raceSpeed*.12)*steeringPower,-24,24);
    raceCar.position.x=x+raceLateral;
    raceCar.position.z=z;raceCar.position.y=.02;
    raceCar.rotation.y=-raceSteer*.42;
    raceCar.rotation.z=-raceSteer*.075;raceCar.position.y=.02+Math.sin(performance.now()*.012)*.018*(raceSpeed/30);
    if(raceGhost&&raceGhostData.length>1){let idx=0;while(idx<raceGhostData.length-1&&raceGhostData[idx+1][0]<raceDistance)idx++;const g=raceGhostData[Math.min(idx,raceGhostData.length-1)];raceGhost.position.set(raceCurveX(-g[0])+g[1],.02,-g[0]);}
    for(const coin of raceCoins){if(!coin.collected&&Math.abs(z-coin.mesh.position.z)<2&&Math.abs(raceCar.position.x-coin.mesh.position.x)<1.8){coin.collected=true;coin.mesh.visible=false;wallet++;raceBestCoins++;saveWallet();updateShopUI();updateRaceControls();tone(760,1180,.12,"sine",.12);}}
    for(const pad of raceBoostPads){if(!pad.used&&Math.abs(z-pad.z)<2.1&&Math.abs(raceCar.position.x-pad.x)<5.1){pad.used=true;raceSpeed=Math.min(52,raceSpeed+14);playBoostSound();say("BOOST! Turbo-Schub!");}}
    if(Math.abs(raceLateral)>9.15){
      setEngineSound(false);running=false;won=false;timerEndTime=performance.now();
      const crashTime=(timerEndTime-runStartTime)/1000;
      $("overlay-title").textContent="💥 VON DER STRECKE ABGEKOMMEN!";
      $("overlay-copy").textContent="Du hast die Kurve nicht erwischt und bist von der Fahrbahn abgekommen. Strecke: "+Math.floor(raceDistance)+" m · Zeit: "+crashTime.toFixed(2)+" s. Versuch es noch einmal!";
      startButton.textContent="NOCH EIN VERSUCH ↗";overlay.hidden=false;say("Von der Strecke abgekommen!");return;
    }
    const elapsed=(performance.now()-runStartTime)/1000;
    heightValue.textContent=Math.floor(raceDistance)+" m";levelValue.textContent=Math.min(100,Math.floor(raceDistance/8))+"%";
    timerValue.textContent=elapsed.toFixed(2)+" s";gemValue.textContent=raceBest?raceBest.toFixed(2)+" s":"—";
    const rs=$("race-status");if(rs)rs.textContent="NITRO "+Math.round(raceNitro)+"% · DRIFT "+Math.round(raceDrift)+" · MÜNZEN "+raceBestCoins+" · "+["NEON CITY","DESERT CANYON","COASTAL GP"][raceTrackIndex]+" · AUTO "+(raceCarIndex+1)+"/6";
    if(raceDistance>=800){
      setEngineSound(false);running=false;won=true;timerEndTime=performance.now();playWinSound();
      const result=(timerEndTime-runStartTime)/1000,record=!raceBest||result<raceBest;
      if(record){raceBest=result;try{localStorage.setItem("skybound-car-best",String(raceBest));localStorage.setItem("skybound-race-ghost",JSON.stringify(raceRunSamples));raceGhostData=raceRunSamples;}catch(_){}}
      $("overlay-title").textContent=record?"NEUER BESTZEIT-REKORD!":"RENNEN GESCHAFFT!";
      $("overlay-copy").textContent="Deine Zeit: "+result.toFixed(2)+" Sekunden. Bestzeit: "+raceBest.toFixed(2)+" Sekunden.";
      startButton.textContent="NOCH EIN RENNEN ↗";overlay.hidden=false;say(record?"Neue persönliche Bestzeit!":"Versuch, deine Bestzeit zu schlagen!");
    }
  }
  function setGameMode(mode){
    setEngineSound(false);
    // Switching maps cancels any active start countdown immediately.
    countdownEndsAt=0;
    const countdownOverlay=$("race-countdown");
    if(countdownOverlay){countdownOverlay.hidden=true;countdownOverlay.classList.remove("go");}
    gameMode=mode;const raceStatus=$("race-status");if(raceStatus)raceStatus.hidden=mode!=="car";platforms.forEach(p=>{p.group.visible=mode!=="car"&&mode!=="runner"&&mode!=="snow";});updateRaceControls();player.visible=mode!=="car";if(snowRushGroup)snowRushGroup.visible=mode==="snow";const touchJump=$("touch-jump"),touchSprint=$("touch-sprint"),touchClimb=$("touch-climb");if(touchJump)touchJump.textContent=mode==="car"?"NITRO": "SPRINGEN";if(touchSprint){touchSprint.hidden=false;touchSprint.textContent=mode==="car"?"AUTO":"SPRINT";}if(touchClimb)touchClimb.hidden=mode==="car"||mode==="parkour";
    // Snow Rush should have a clear alpine view; other maps keep their soft distance fog.
    if(mode==="car"){
      const sky=raceTrackIndex===1?0xe9ad70:raceTrackIndex===2?0x74c9df:0x18294a;
      scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,raceTrackIndex===1?75:raceTrackIndex===2?90:65,raceTrackIndex===1?230:raceTrackIndex===2?270:205);
    }else{scene.background=new THREE.Color(0x8bbbd5);scene.fog=mode==="snow"?null:new THREE.Fog(0x8bbbd5,55,145);}
    if(mode!=="car"){$("height-value").parentElement.querySelector("small").textContent="HÖHE";$("gem-value").parentElement.querySelector("small").textContent="KRISTALLE";$("level-value").parentElement.querySelector("small").textContent="STRECKE";$("timer-value").parentElement.querySelector("small").textContent="ZEIT";}
    const mapSwitchButton=$("map-switch-button"),carButton=$("car-race-button"),snowButton=$("snow-rush-button");
    if(mapSwitchButton)mapSwitchButton.textContent="LASER RUN SPIELEN ↗";
    if(carButton)carButton.textContent=mode==="car"?"↩ ZUR ONLY-UP-MAP":"SPIELEN ↗";
    if(snowButton)snowButton.textContent=mode==="snow"?"↔ ZUR PARKOUR-MAP WECHSELN":"❄ SNOW RUSH · BESTZEIT SCHLAGEN";
    if(mode==="snow"){
      buildSnowRush();player.visible=false;parkourObjects.forEach(object=>object.visible=false);if(runnerGroup)runnerGroup.visible=false;if(raceGroup)raceGroup.visible=false;snowRushGroup.visible=true;
      $("height-value").parentElement.querySelector("small").textContent="STRECKE";$("gem-value").parentElement.querySelector("small").textContent="MÜNZEN";$("level-value").parentElement.querySelector("small").textContent="FORTSCHRITT";$("timer-value").parentElement.querySelector("small").textContent="ZEIT";
      $("overlay-title").textContent="SNOW RUSH";$("overlay-copy").textContent="Setz dich auf deinen Schlitten! A/D oder Pfeiltasten zum Lenken, LEERTASTE für Extrasprünge. Fahre über leuchtende Turbo-Pads vor den Schanzen, springe über Hindernisse und sammle Münzen. Scharfe Kurven warten auf dich!";
      startButton.textContent="SNOW RUSH STARTEN ↗";document.querySelector(".game-heading h2 span")?.replaceChildren(document.createTextNode("— Snow Rush"));say("A/D lenken · Leertaste springen · Münzen sammeln!");
    }else if(mode==="car"){
      buildCarRace();raceSpeed=0;raceDistance=0;raceLateral=0;player.visible=false;parkourObjects.forEach(object=>object.visible=false);if(runnerGroup)runnerGroup.visible=false;raceGroup.visible=true;
      $("height-value").parentElement.querySelector("small").textContent="STRECKE";$("gem-value").parentElement.querySelector("small").textContent="BESTZEIT";$("level-value").parentElement.querySelector("small").textContent="FORTSCHRITT";$("timer-value").parentElement.querySelector("small").textContent="ZEIT";
      $("overlay-title").textContent="TIME ATTACK";$("overlay-copy").textContent="Das Auto fährt automatisch vorwärts. Du steuerst nur mit A/D oder ←/→. LEERTASTE zündet Nitro. T wechselt Strecke, C schaltet für 8 Kristalle ein Auto frei. Sammle Münzen und drifte für Bonus.";
      startButton.textContent="AUTORENNEN STARTEN ↗";document.querySelector(".game-heading h2 span")?.replaceChildren(document.createTextNode("— Time Attack"));
      say("Das Auto fährt automatisch · A/D lenken · Leertaste Nitro.");
    }else if(mode==="runner"){
      buildRunnerMap();parkourObjects.forEach(object=>object.visible=false);if(raceGroup)raceGroup.visible=false;runnerGroup.visible=true;
      $("overlay-title").textContent="LASER RUN";
      $("overlay-copy").textContent="Laufe automatisch geradeaus und weiche den Lasern mit A und D aus. Leertaste hilft beim Springen.";
      startButton.textContent="LASER-RUN STARTEN ↗";
      document.querySelector(".game-heading h2 span")?.replaceChildren(document.createTextNode("— Laser Run"));
      say("Laser Run: A/D zum Ausweichen, Leertaste zum Springen.");
    }else{
      player.visible=true;if(runnerGroup)runnerGroup.visible=false;if(raceGroup)raceGroup.visible=false;
      parkourObjects.forEach(object=>object.visible=true);
      $("height-value").parentElement.querySelector("small").textContent="HÖHE";$("gem-value").parentElement.querySelector("small").textContent="KRISTALLE";$("level-value").parentElement.querySelector("small").textContent="STRECKE";$("timer-value").parentElement.querySelector("small").textContent="ZEIT";
      $("overlay-title").textContent="READY TO CLIMB?";
      $("overlay-copy").textContent="24 Plattformen. Keine Checkpoints. Ein Weg zum Gipfel.";
      startButton.textContent="SPIEL STARTEN ↗";
      document.querySelector(".game-heading h2 span")?.replaceChildren(document.createTextNode("— Only Up"));
      say("Only Up ausgewählt.");
    }
    // Keep the Only Up floating islands exclusive to the Only Up mode.
    platforms.forEach(platform=>{platform.group.visible=mode==="parkour";});
    running=false;won=false;resetGame();overlay.hidden=false;
  }
  function updateRunner(dt){
    const oldZ=player.position.z,oldCenter=runnerCurveX(oldZ);
    const strafe=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
    const targetStrafe=strafe*CONFIG.walkSpeed*1.12;
    runnerStrafeVelocity+=(targetStrafe-runnerStrafeVelocity)*Math.min(1,dt*10);
    player.position.z-=11.2*(performance.now()<speedUntil?1.28:1)*dt;
    walkClock+=dt*15;
    const newCenter=runnerCurveX(player.position.z);
    player.position.x+=newCenter-oldCenter+runnerStrafeVelocity*dt;
    const relativeX=player.position.x-newCenter;
    if(relativeX<-4.65){player.position.x=newCenter-4.65;if(runnerStrafeVelocity<0)runnerStrafeVelocity=0;}
    if(relativeX>4.65){player.position.x=newCenter+4.65;if(runnerStrafeVelocity>0)runnerStrafeVelocity=0;}
    player.position.y=0;player.rotation.y=0;
    // One jump per key press, with a slightly tighter timing window.
    if(keys[" "]&&runnerJumpArmed&&!runnerJumping&&runnerJumpCooldown<=0){
      runnerJumping=true;runnerJumpStart=performance.now();runnerJumpCooldown=.72;runnerJumpArmed=false;playJumpSound();
    }
    if(runnerJumpCooldown>0)runnerJumpCooldown=Math.max(0,runnerJumpCooldown-dt);
    if(runnerJumping){
      const t=(performance.now()-runnerJumpStart)/820;
      if(t>=1)runnerJumping=false;
      else player.position.y=Math.sin(Math.PI*t)*(performance.now()<boostUntil?2.25:1.75);
    }
    for(const pickup of runnerPickups){
      if(!pickup.collected&&Math.hypot(player.position.x-pickup.mesh.position.x,player.position.z-pickup.mesh.position.z)<1.05&&player.position.y<1.8){
        pickup.collected=true;pickup.mesh.visible=false;wallet++;score++;saveWallet();updateShopUI();say("Kristall eingesammelt! +1");
      }
    }
    for(const gate of runnerGates){
      const inBeamLane=Math.abs(player.position.x-gate.gap)>.98;
      const overlapsBeam=player.position.y<gate.beamY+.16&&player.position.y+CONFIG.playerHeight>gate.beamY-.16;
      if(!gate.passed&&inBeamLane&&overlapsBeam&&Math.abs(player.position.z-gate.z)<.48){
        playLaserSound();
        if(shieldCharges>0){shieldCharges--;gate.passed=true;say("Schutzschild hat den Laser abgefangen!");continue;}
        finishFall();say(gate.beamY>1?"Hoher Laser! Weiche rechtzeitig mit A/D aus.":"Laser getroffen! Springe im richtigen Moment.");return;
      }
    }
    heightValue.textContent=Math.max(0,Math.floor(-player.position.z))+" m";gemValue.textContent=String(wallet);
    levelValue.textContent=Math.min(15,Math.max(1,Math.floor((-player.position.z-2)/10.5)+1)).toString().padStart(2,"0")+" / 15";
    const elapsed=Math.max(0,Math.floor((performance.now()-runStartTime)/1000));
    timerValue.textContent=String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0");
    if(player.position.z<-176){
      running=false;won=true;timerEndTime=performance.now();playWinSound();
      $("overlay-title").textContent="LASER RUN COMPLETE!";
      $("overlay-copy").textContent="Geschafft! Du hast alle 15 Kurven und Laser überwunden.";
      startButton.textContent="NOCHMAL SPIELEN ↗";overlay.hidden=false;say("Laser Run geschafft!");
    }
  }
  function buildPlayer(){
    player=new THREE.Group();rig=new THREE.Group();player.add(rig);scene.add(player);
    const hoodie=mat(0x286f91,.72),hoodDark=mat(0x17465d,.88),skin=mat(0xe5b58f,.78),hair=mat(0x30251f,.9),pants=mat(0x29364c,.82),shoes=mat(0xf0eee7,.48),orange=mat(0xe37b42,.68);
    const trim=mat(0x9bd8d1,.55),dark=mat(0x142432,.8),sole=mat(0x202a32,.9),lace=mat(0xffffff,.55);
    playerMaterials={hoodie,pants,pack:orange};
    const sphere=(parent,material,pos,scale,segments=12)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1,segments,Math.max(8,segments-2)),material);m.position.set(...pos);m.scale.set(...scale);parent.add(m);return m;};
    const box=(parent,material,size,pos)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),material);m.position.set(...pos);parent.add(m);return m;};
    const link=(parent,material,a,b,radius,radial=8)=>{const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),m=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,delta.length(),radial),material);m.position.copy(av.add(bv).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());parent.add(m);return m;};

    // Layered hoodie torso with pocket, zipper, drawstrings and reinforced seams.
    const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.7,5,12),hoodie);torso.position.y=1.05;rig.add(torso);rig.userData.torso=torso;
    const hood=new THREE.Mesh(new THREE.SphereGeometry(.37,16,12),hoodDark);hood.position.set(0,1.65,.12);hood.scale.set(1,.8,.85);rig.add(hood);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.28,18,14),skin);head.position.y=1.79;rig.add(head);
    const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.3,16,12),hair);hairCap.scale.set(1,.53,.96);hairCap.position.set(0,1.99,.015);rig.add(hairCap);
    // Hair fringe and side locks.
    sphere(rig,hair,[0,1.91,-.235],[.23,.105,.09],12);
    sphere(rig,hair,[-.235,1.82,-.04],[.075,.19,.09],10);
    sphere(rig,hair,[.235,1.82,-.04],[.075,.19,.09],10);
    // Face details sit on the forward (-Z) side.
    const eye=mat(0x20242a,.35),white=mat(0xf8f4e9,.3),mouth=mat(0x854c43,.7);
    sphere(rig,white,[-.095,1.81,-.247],[.044,.035,.018],10);
    sphere(rig,white,[.095,1.81,-.247],[.044,.035,.018],10);
    sphere(rig,eye,[-.095,1.81,-.265],[.019,.025,.012],8);
    sphere(rig,eye,[.095,1.81,-.265],[.019,.025,.012],8);
    link(rig,hair,[-.14,1.87,-.25],[-.055,1.88,-.26],.018,6);
    link(rig,hair,[.055,1.88,-.26],[.14,1.87,-.25],.018,6);
    sphere(rig,skin,[0,1.745,-.28],[.035,.035,.035],8);
    link(rig,mouth,[-.055,1.695,-.267],[.055,1.695,-.267],.012,6);

    // Backpack, shoulder straps and orange details.
    const pack=new THREE.Mesh(new THREE.BoxGeometry(.52,.65,.28),orange);pack.position.set(0,1.07,.41);rig.add(pack);
    box(rig,dark,[.36,.38,.035],[0,1.1,.565]);
    box(rig,trim,[.17,.045,.025],[0,1.28,.59]);
    [-1,1].forEach(side=>{
      link(rig,orange,[side*.29,1.53,-.13],[side*.2,.83,-.29],.052,8);
      sphere(rig,trim,[side*.29,1.52,-.13],[.065,.065,.035],8);
    });
    box(rig,hoodDark,[.38,.18,.035],[0,.79,-.335]);
    box(rig,trim,[.035,.68,.025],[0,1.05,-.382]);
    for(const side of [-1,1]){
      link(rig,trim,[side*.055,1.47,-.385],[side*.065,1.28,-.39],.012,6);
      sphere(rig,orange,[side*.065,1.27,-.39],[.025,.025,.018],8);
    }
    // Arms with shoulder pads, cuffs and hands.
    arms=[];legs=[];
    for(const side of [-1,1]){
      const arm=new THREE.Group();arm.position.set(side*.44,1.36,0);rig.add(arm);
      sphere(arm,hoodDark,[0,.02,0],[.16,.17,.16],10);
      const sleeve=new THREE.Mesh(new THREE.CapsuleGeometry(.135,.48,5,10),hoodie);sleeve.position.y=-.34;arm.add(sleeve);
      const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.115,.125,.09,10),trim);cuff.position.y=-.61;arm.add(cuff);
      const hand=new THREE.Mesh(new THREE.SphereGeometry(.12,12,9),skin);hand.position.y=-.72;arm.add(hand);
      sphere(arm,skin,[0,-.78,-.045],[.075,.055,.09],8);
      arms.push(arm);
      const leg=new THREE.Group();leg.position.set(side*.19,.66,0);rig.add(leg);
      const trouser=new THREE.Mesh(new THREE.CapsuleGeometry(.15,.43,5,10),pants);trouser.position.y=-.29;leg.add(trouser);
      // Cargo pocket and stitched knee panel.
      box(leg,dark,[.19,.19,.045],[side*.025,-.22,-.139]);
      box(leg,trim,[.13,.018,.012],[side*.025,-.13,-.165]);
      box(leg,hoodDark,[.22,.13,.035],[0,-.47,-.13]);
      const shoe=new THREE.Group();shoe.position.set(0,-.61,-.07);leg.add(shoe);
      box(shoe,sole,[.33,.09,.46],[0,-.035,-.015]);
      const upper=new THREE.Mesh(new THREE.BoxGeometry(.31,.16,.42),shoes);upper.position.set(0,.035,-.015);shoe.add(upper);
      box(shoe,orange,[.315,.035,.09],[0,.025,-.17]);
      for(let laceIndex=0;laceIndex<3;laceIndex++)link(shoe,lace,[-.075,.12,-.13+laceIndex*.09],[.075,.12,-.13+laceIndex*.09],.009,5);
      legs.push(leg);
    }
    // Small sleeve badge and backpack side pockets.
    sphere(rig,trim,[.575,1.29,-.015],[.035,.065,.035],8);
    box(rig,dark,[.12,.28,.3],[.29,1.04,.42]);
    box(rig,orange,[.13,.045,.31],[.29,1.17,.42]);
  }
  function buildCrystals(){
    crystals=[];const crystalMat=new THREE.MeshStandardMaterial({color:0x55eaff,metalness:.45,roughness:.2,emissive:0x087b9c,emissiveIntensity:.65});
    ROUTE.forEach((p,i)=>{
      if(i>0&&i<ROUTE.length-1&&i%3===1){const m=new THREE.Mesh(new THREE.OctahedronGeometry(.29),crystalMat);m.position.set(p[0],p[1]+1.05,p[2]);scene.add(m);crystals.push({mesh:m,collected:false});}
      if(i>4&&i<ROUTE.length-2&&i%6===4){const secretMat=new THREE.MeshStandardMaterial({color:0xffd66e,metalness:.55,roughness:.16,emissive:0xb87919,emissiveIntensity:1.25});const secret=new THREE.Mesh(new THREE.OctahedronGeometry(.39),secretMat);const side=i%2?1:-1;secret.position.set(p[0]+side*(p[3]+1.05),p[1]+.9,p[2]-.35);secret.rotation.z=.35;scene.add(secret);crystals.push({mesh:secret,collected:false,secret:true});}
    });
  }
  function buildShop(){
    const shop=new THREE.Group();shop.position.set(-4.35,0,3.45);scene.add(shop);
    const wood=mat(0x81502f),woodLight=mat(0xb87943),cloth=mat(0x287c91),trim=mat(0xf0c66c);
    const counter=new THREE.Mesh(new THREE.BoxGeometry(2.5,.85,.85),wood);counter.position.set(0,.55,0);shop.add(counter);
    const top=new THREE.Mesh(new THREE.BoxGeometry(2.8,.13,1.05),woodLight);top.position.set(0,1.05,0);shop.add(top);
    [-1.05,1.05].forEach(x=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,2.35,8),wood);post.position.set(x,1.25,-.35);shop.add(post);});
    const canopy=new THREE.Mesh(new THREE.BoxGeometry(2.55,.16,1.35),cloth);canopy.position.set(0,2.35,-.35);shop.add(canopy);
    const sign=new THREE.Mesh(new THREE.BoxGeometry(1.45,.48,.09),woodLight);sign.position.set(0,1.85,-.98);shop.add(sign);
    const letters=new THREE.Mesh(new THREE.BoxGeometry(.95,.07,.025),trim);letters.position.set(0,1.88,-1.04);shop.add(letters);
    const npc=new THREE.Group();npc.position.set(.15,0,1.15);shop.add(npc);
    const shirt=mat(0x4a8f9a),pants=mat(0x39435b),skin=mat(0xdca77f),hair=mat(0x3b2922);
    const body=new THREE.Mesh(new THREE.CapsuleGeometry(.27,.55,4,8),shirt);body.position.y=1.02;npc.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin);head.position.y=1.72;npc.add(head);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.235,12,8),hair);cap.scale.y=.48;cap.position.y=1.88;npc.add(cap);
    for(const side of [-1,1]){
      const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.105,.4,3,6),pants);leg.position.set(side*.13,.38,0);npc.add(leg);
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.42,3,6),shirt);arm.position.set(side*.34,1.03,0);arm.rotation.z=side*-.16;npc.add(arm);
    }
    const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.18),new THREE.MeshStandardMaterial({color:0x55eaff,emissive:0x087b9c,emissiveIntensity:.8,metalness:.4,roughness:.2}));
    gem.position.set(0,1.32,-.58);shop.add(gem);
    shop.userData.gem=gem;
  }
  function nearShop(){
    return Math.hypot(player.position.x+4.2,player.position.z-4.6)<5.2&&player.position.y<1.8;
  }
  function useShop(){
    openShop();return;
    if(score<3){say("HÄNDLER: 3 Kristalle für einen Feder-Sprung. Sammle noch "+(3-score)+"!");return;}
    score-=3;
    boostUntil=performance.now()+20000;
    // Launch immediately when the spring is purchased, then keep boosted jumps for 20 seconds.
    vy=CONFIG.jumpVelocity*2.0;
    grounded=false;
    climbAction=null;
    landingClock=0;
    say("FEDER AKTIV! RIESENSPRUNG! 20 Sekunden stärkere Sprünge – drücke LEERTASTE zum Springen.");
    updateHUD();
  }
  function updateHUD(){
    const elapsed=Math.max(0,Math.floor((((timerEndTime===null)?performance.now():timerEndTime)-runStartTime)/1000));
    timerValue.textContent=String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0");
    heightValue.textContent=Math.max(0,Math.floor(player.position.y))+" m";gemValue.textContent=String(wallet);
    let current=0;for(let i=0;i<platforms.length;i++)if(player.position.y>=platforms[i].top-.02)current=i;
    levelValue.textContent=String(Math.min(24,current+1)).padStart(2,"0")+" / 24";
  }
  function resetGame(){
    countdownEndsAt=0;runStartTime=performance.now();timerEndTime=null;boostUntil=0;speedUntil=0;runnerJumping=false;runnerJumpCooldown=0;runnerJumpArmed=true;runnerStrafeVelocity=0;
    player.position.set(ROUTE[0][0],ROUTE[0][1]+.02,ROUTE[0][2]);
    if(gameMode==="runner")player.position.set(0,.02,0);
    if(gameMode==="snow"){buildSnowRush();snowRushDistance=0;snowRushLateral=0;snowRushSteerVelocity=0;snowRushSpeed=0;snowRushJumping=false;snowRushJumpArmed=true;snowRushBoostUntil=0;snowRushBoostPads.forEach(p=>p.used=false);snowRushRamps.forEach(p=>p.used=false);snowRushSled.position.set(snowRushCurveX(12),.12,12);snowRushCoins.forEach(c=>{c.collected=false;c.mesh.visible=true;});}
    if(gameMode==="car"){buildCarRace();raceDistance=0;raceSpeed=0;raceLateral=0;raceSteer=0;raceNitro=100;raceDrift=0;raceBestCoins=0;raceRunSamples=[];raceSampleClock=0;raceBoostPads.forEach(p=>p.used=false);raceCoins.forEach(c=>{c.collected=false;c.mesh.visible=true;});raceCar.position.set(raceCurveX(0),.02,0);}
    player.rotation.set(0,0,0);
    rig.rotation.set(0,0,0);rig.position.set(0,0,0);rig.scale.set(1,1,1);
    yaw=0;pitch=.16;vy=0;grounded=true;climbAction=null;score=0;walkClock=0;landingClock=0;jumpVx=0;jumpVz=0;coyoteUntil=0;jumpBufferedUntil=0;
    resetParkourSpecials();crystals.forEach(c=>{c.collected=false;c.mesh.visible=true;});runnerPickups.forEach(c=>{c.collected=false;c.mesh.visible=true;});runnerGates.forEach(g=>{g.passed=false;});
    climbPrompt.style.display="none";$("shop-prompt").style.display="none";updateHUD();
  }
  function startGame(){
    resetGame();beginRestartCountdown("START IN 3");
  }
  function isInsideTop(p,x,z){
    const r=Math.max(.15,p.radius-CONFIG.playerRadius*.55),dx=(x-p.x)/r,dz=(z-p.z)/r;
    return dx*dx+dz*dz<=1;
  }
  function solveCollisions(oldX,oldY,oldZ){
    let x=player.position.x,y=player.position.y,z=player.position.z,onTop=false;
    for(const p of platforms){
      if(p.vanished)continue;
      const inside=isInsideTop(p,x,z);
      if(inside&&vy<=0&&oldY>=p.top-.012&&y<=p.top){y=p.top;vy=0;onTop=true;if(p.vanishing&&!p.triggeredAt)p.triggeredAt=performance.now();continue;}
      if(inside&&vy>0&&oldY+CONFIG.playerHeight<=p.bottom+.002&&y+CONFIG.playerHeight>=p.bottom){y=p.bottom-CONFIG.playerHeight;vy=0;continue;}
      const overlap=y<p.top-.025&&y+CONFIG.playerHeight>p.bottom+.02;
      if(overlap){
        const depth=clamp((p.top-(y+.45))/(p.top-p.bottom),0,1),wall=p.radius*(1-depth*.58)+CONFIG.playerRadius;
        const dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz);
        if(dist<wall&&dist>.0001){const f=wall/dist;x=p.x+dx*f;z=p.z+dz*f;}
      }
    }
    player.position.set(x,y,z);grounded=onTop;
  }
  function findClimbTarget(){
    let best=null,bestScore=Infinity;
    for(const p of platforms){
      const rise=p.top-player.position.y;if(rise<.3||rise>CONFIG.climbReach)continue;
      const d=Math.hypot(player.position.x-p.x,player.position.z-p.z);
      if(d<p.radius*.58||d>p.radius+1.05)continue;
      const candidate=d+rise*.2;if(candidate<bestScore){best=p;bestScore=candidate;}
    }
    return best;
  }
  function beginClimb(){
    if(gameMode==="parkour"||!running||climbAction)return;
    const p=findClimbTarget();if(!p){say("Keine Kletterkante in Reichweite.");return;}
    const dx=player.position.x-p.x,dz=player.position.z-p.z,len=Math.hypot(dx,dz)||1;
    climbAction={from:player.position.clone(),to:new THREE.Vector3(p.x+dx/len*p.radius*.34,p.top,p.z+dz/len*p.radius*.34),time:0,duration:CONFIG.climbDuration};
    vy=0;grounded=false;say("Du ziehst dich an der Kante hoch!");
  }
  function updateParkourSpecials(dt,time){
    for(const p of parkourSpecials){
      if(p.moving&&!p.vanished){
        const previousX=p.x;
        const nextX=p.homeX+Math.sin(time*.00105+p.index*1.7)*1.55;
        const deltaX=nextX-previousX;
        if(grounded&&Math.abs(player.position.y-p.top)<.06&&isInsideTop(p,player.position.x,player.position.z))player.position.x+=deltaX;
        p.x=nextX;p.group.position.x=nextX;
      }
      if(p.vanishing&&p.triggeredAt&&!p.vanished){
        const elapsed=time-p.triggeredAt;
        if(elapsed>950){p.vanished=true;p.group.visible=false;}
        else if(elapsed>550){p.group.scale.setScalar(Math.max(.08,1-(elapsed-550)/400));}
      }
    }
  }
  function resetParkourSpecials(){
    for(const p of parkourSpecials){p.x=p.homeX;p.group.position.x=p.homeX;p.group.scale.set(1,1,1);p.group.visible=gameMode==="parkour";p.triggeredAt=0;p.vanished=false;}
    for(const p of platforms){p.group.visible=gameMode==="parkour";}
  }
  function animateCharacter(dt){
    if(gameMode==="car")return;
    let ax=[0,0],az=[0,0],lx=[0,0],body=0,bob=0;
    const moving=gameMode==="runner"||keys.w||keys.a||keys.s||keys.d||keys.arrowup||keys.arrowdown||keys.arrowleft||keys.arrowright;
    if(climbAction){ax=[-.65,-.65];az=[.9,-.9];lx=[.35,-.35];body=-.1;}
    else if(!grounded){if(vy>0){ax=[-.45,-.45];az=[.8,-.8];lx=[.72,.48];body=-.1;}else{ax=[-.2,-.2];az=[1.05,-1.05];lx=[-.15,.24];body=.12;}}
    else if(moving){const runner=gameMode==="runner",s=Math.sin(walkClock)*(runner?.82:.62);ax=[-s*.9,s*.9];lx=[s,-s];bob=Math.abs(Math.sin(walkClock*2))*(runner?.055:.04);if(runner)body=-.1;}
    const ease=1-Math.exp(-13*dt),blend=(o,k,v)=>{o[k]+=(v-o[k])*ease;};
    arms.forEach((a,i)=>{blend(a.rotation,"x",ax[i]);blend(a.rotation,"z",az[i]);});
    legs.forEach((l,i)=>blend(l.rotation,"x",lx[i]));
    blend(rig.rotation,"x",body);blend(rig.position,"y",bob);
    if(landingClock>0){rig.scale.y=1-Math.sin(landingClock/.2*Math.PI)*.12;landingClock=Math.max(0,landingClock-dt);}
    else rig.scale.y+=(1-rig.scale.y)*ease;
  }
  function beginRestartCountdown(label){
    setEngineSound(false);running=false;won=false;runStartTime=0;countdownSoundNumber=0;countdownEndsAt=performance.now()+3000;overlay.hidden=true;
    const countdown=$("race-countdown");countdown.hidden=false;countdown.classList.remove("go");
    $("race-countdown-number").textContent="3";countdown.querySelector(".countdown-label").textContent="BEREIT?";
    say(label||"NEUSTART IN 3");previousTime=performance.now();
  }
  function finishFall(){resetGame();beginRestartCountdown("GESTORBEN! NEUSTART IN 3");}
  function gameLoop(time){
    requestAnimationFrame(gameLoop);const frameDt=Math.min((time-previousTime)/1000,.035);previousTime=time;
    if(countdownEndsAt&&!running){
      const left=Math.ceil((countdownEndsAt-time)/1000),countdown=$("race-countdown");
      if(left>0){
        if(left!==countdownSoundNumber){countdownSoundNumber=left;playCountdownSound(left);}
        $("race-countdown-number").textContent=String(left);
        countdown.classList.remove("go");
        countdown.querySelector(".countdown-label").textContent="BEREIT?";
        say("START IN "+left);
      }else if(time<countdownEndsAt+650){
        $("race-countdown-number").textContent="LOS!";
        countdown.classList.add("go");
        countdown.querySelector(".countdown-label").textContent="AUF DIE PLÄTZE!";
      }else{
        countdownEndsAt=0;countdown.hidden=true;countdown.classList.remove("go");
        running=true;runStartTime=time;say("LOS! Viel Glück!");
      }
    }
    if(running&&$("shop-modal").hidden&&$("settings-modal").hidden){
      if(gameMode==="parkour")updateParkourSpecials(frameDt,time);
      if(gameMode==="snow"){
        updateSnowRush(frameDt);
      }else if(gameMode==="car"){
        updateCarRace(frameDt);
      }else if(gameMode==="runner"){
        updateRunner(frameDt);
      }else if(climbAction){
        climbAction.time+=frameDt;const t=clamp(climbAction.time/climbAction.duration,0,1);
        player.position.lerpVectors(climbAction.from,climbAction.to,smooth(t));
        if(t>=1){player.position.copy(climbAction.to);climbAction=null;vy=0;grounded=true;landingClock=.2;say("Oben angekommen!");}
      }else{
        const steps=Math.max(1,Math.ceil(frameDt/.01)),dt=frameDt/steps;
        for(let step=0;step<steps;step++){
          const f=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0),r=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
          let dx=0,dz=0;
          if(f||r){const n=Math.hypot(f,r),ff=f/n,rr=r/n,mx=-Math.sin(yaw)*ff+Math.cos(yaw)*rr,mz=-Math.cos(yaw)*ff-Math.sin(yaw)*rr,speed=(keys.shift?CONFIG.sprintSpeed:CONFIG.walkSpeed)*(performance.now()<speedUntil?1.28:1);dx=mx*speed*dt;dz=mz*speed*dt;player.rotation.y=Math.atan2(-mx,-mz);walkClock+=dt*(keys.shift?14:10.5);}
          const ox=player.position.x,oy=player.position.y,oz=player.position.z;player.position.x+=dx;player.position.z+=dz;
          vy-=CONFIG.gravity*dt;
          player.position.y+=vy*dt;
          const was=grounded;solveCollisions(ox,oy,oz);if(grounded)coyoteUntil=performance.now()+110;if(!was&&grounded)landingClock=.2;
          if(jumpBufferedUntil>performance.now()&&grounded){vy=CONFIG.jumpVelocity*(performance.now()<boostUntil?1.4:1);grounded=false;jumpBufferedUntil=0;landingClock=0;playJumpSound();}
        }
        if(player.position.y < -5){finishFall();}
        else{
          crystals.forEach(c=>{if(c.collected)return;c.mesh.rotation.y+=frameDt*1.4;if(player.position.distanceTo(c.mesh.position)<(c.secret?1.35:1.2)){c.collected=true;c.mesh.visible=false;score++;wallet+=c.secret?3:1;saveWallet();updateShopUI();if(c.secret)say("GEHEIMKRISTALL! +3 KRISTALLE!");}});
          climbPrompt.style.display=findClimbTarget()?"block":"none";
          $("shop-prompt").style.display=nearShop()?"block":"none";
          if(nearShop())$("shop-prompt").textContent="F · SHOP ÖFFNEN";
          const summit=platforms[platforms.length-1];
          if(player.position.y>=summit.top-.02&&Math.hypot(player.position.x-summit.x,player.position.z-summit.z)<summit.radius*.7){
            running=false;won=true;timerEndTime=performance.now();playWinSound();climbPrompt.style.display="none";
            $("overlay-title").textContent="SUMMIT REACHED!";
            $("overlay-copy").textContent="Du hast den Gipfel erreicht und "+score+" Kristalle gesammelt.";
            startButton.textContent="NOCHMAL SPIELEN ↗";overlay.hidden=false;say("Geschafft!");
          }
        }
      }
      if(gameMode!=="runner"&&gameMode!=="snow")updateHUD();animateCharacter(frameDt);
    }
    const follow=gameMode==="car"?raceCar:gameMode==="snow"?snowRushSled:player;const target=new THREE.Vector3(follow.position.x,follow.position.y+1.25,follow.position.z),d=gameMode==="runner"?9:gameMode==="car"?11:gameMode==="snow"?10.5:CONFIG.cameraDistance,h=Math.cos(pitch)*d;
    const desired=gameMode==="car"?new THREE.Vector3(target.x+Math.sin(raceCar.rotation.y)*12,target.y+5.2,target.z+Math.cos(raceCar.rotation.y)*12):new THREE.Vector3(target.x+Math.sin(yaw)*h,target.y+Math.sin(pitch)*d+1,target.z+Math.cos(yaw)*h);
    camera.position.lerp(desired,1-Math.exp(-(gameMode==="car"?12:8)*frameDt));camera.lookAt(target);renderer.render(scene,camera);
  }
  function bindControls(){
    $("map-switch-button").addEventListener("click",()=>setGameMode("runner"));
    $("only-up-button").addEventListener("click",()=>{setGameMode("parkour");$("game-stage").scrollIntoView({behavior:"smooth"});});
    $("car-race-button").addEventListener("click",()=>setGameMode(gameMode==="car"?"parkour":"car"));
    
    $("race-track-button").addEventListener("click",changeRaceTrack);
    $("race-buy-car-button").addEventListener("click",buyRaceCar);
    $("snow-rush-button").addEventListener("click",()=>setGameMode(gameMode==="snow"?"parkour":"snow"));
    $("shop-button").addEventListener("click",openShop);
    $("settings-button").addEventListener("click",openSettings);
    $("settings-close").addEventListener("click",closeSettings);
    $("settings-modal").addEventListener("click",e=>{if(e.target===$("settings-modal"))closeSettings();});
    $("music-volume").addEventListener("input",e=>setMusicVolume(e.target.value));
    $("effects-volume").addEventListener("input",e=>setEffectsVolume(e.target.value));
    $("shop-close").addEventListener("click",closeShop);
    $("shop-modal").addEventListener("click",e=>{if(e.target===$("shop-modal"))closeShop();});
    $("shop-panel").addEventListener("click",e=>e.stopPropagation());
    document.querySelectorAll(".shop-buy").forEach(button=>button.addEventListener("click",()=>buyShopItem(button.dataset.shopItem)));
    document.addEventListener("keydown",e=>{
      if(!$("shop-modal").hidden){
        if(e.key==="Escape"||e.key.toLowerCase()==="f"){e.preventDefault();closeShop();}
        if([" ","ArrowUp","ArrowDown"].includes(e.key))e.preventDefault();
        return;
      }
    });
    startButton.addEventListener("click",()=>{initAudio();if(won){$("overlay-title").textContent="READY TO CLIMB?";$("overlay-copy").textContent="24 Plattformen. Keine Checkpoints. Ein Weg zum Gipfel.";startButton.textContent="SPIEL STARTEN ↗";}startGame();});
    restartButton.addEventListener("click",()=>{initAudio();if(running){resetGame();say("Neustart – zurück zum Start!");}else startGame();});
    const fullscreenButton=$("fullscreen-button");
    const isFullscreen=()=>Boolean(document.fullscreenElement||document.webkitFullscreenElement);
    const enterFullscreen=()=>stage.requestFullscreen?stage.requestFullscreen():stage.webkitRequestFullscreen?stage.webkitRequestFullscreen():null;
    const leaveFullscreen=()=>document.exitFullscreen?document.exitFullscreen():document.webkitExitFullscreen?document.webkitExitFullscreen():null;
    fullscreenButton.addEventListener("click",async()=>{
      try{
        if(!isFullscreen()){
          const result=enterFullscreen();
          if(!result){say("Vollbild wird von diesem Browser nicht unterstützt. Bitte nutze F11.");return;}
          await result;
          // Mobile browsers that support the Screen Orientation API can lock
          // the game to landscape after the user explicitly enters fullscreen.
          if(screen.orientation?.lock){
            try{await screen.orientation.lock("landscape");}catch(_){/* iOS Safari may require manual rotation. */}
          }
        }else{
          const result=leaveFullscreen();
          if(result)await result;
          screen.orientation?.unlock?.();
        }
      }catch(_){say("Vollbild konnte nicht gestartet werden. Bitte nutze F11 oder erlaube Vollbild im Browser.");}
    });
    const updateFullscreenLabel=()=>{fullscreenButton.textContent=isFullscreen()?"⛶ Vollbild verlassen":"⛶ Vollbild";resizeRenderer();};
    document.addEventListener("fullscreenchange",updateFullscreenLabel);
    document.addEventListener("webkitfullscreenchange",updateFullscreenLabel);
    const isTouchDevice=()=>window.matchMedia("(pointer: coarse)").matches||("ontouchstart" in window);
    renderer.domElement.addEventListener("pointerdown",e=>{
      if(!running||!$("shop-modal").hidden)return;
      if(e.pointerType==="touch"){touchLook={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture?.(e.pointerId);}
      else if(document.pointerLockElement!==renderer.domElement){renderer.domElement.requestPointerLock?.();}
    });
    let touchLook=null;
    renderer.domElement.addEventListener("pointermove",e=>{
      if(e.pointerType!=="touch"||!touchLook||!running||!$("shop-modal").hidden)return;
      const dx=e.clientX-touchLook.x,dy=e.clientY-touchLook.y;
      yaw-=dx*CONFIG.cameraSensitivity*1.45;
      pitch=clamp(pitch+dy*.0035,-.12,.72);
      touchLook={x:e.clientX,y:e.clientY};
    });
    const endTouchLook=()=>{touchLook=null;};
    renderer.domElement.addEventListener("pointerup",endTouchLook);
    renderer.domElement.addEventListener("pointercancel",endTouchLook);
    renderer.domElement.addEventListener("contextmenu",e=>e.preventDefault());
    document.addEventListener("pointerlockchange",()=>{say(document.pointerLockElement===renderer.domElement?"Maussteuerung aktiv · ESC zum Freigeben.":"Klicke ins Spiel, um die Maussteuerung zu aktivieren.");});
    document.addEventListener("mousemove",e=>{if(document.pointerLockElement!==renderer.domElement||!running||!$("shop-modal").hidden)return;yaw-=e.movementX*CONFIG.cameraSensitivity;pitch=clamp(pitch+e.movementY*.003,-.12,.72);});
    document.addEventListener("keydown",e=>{
      const k=e.key.toLowerCase();
      if(k==="h"&&!e.repeat){e.preventDefault();if($("settings-modal").hidden)openSettings();else closeSettings();return;}
      if(!$("settings-modal").hidden){if(k==="escape"){e.preventDefault();closeSettings();}return;}
      if(gameMode==="car"&&!running&&!e.repeat&&(k==="t"||k==="c")){e.preventDefault();if(k==="t")changeRaceTrack();else buyRaceCar();return;}
      if(k==="f"&&!e.repeat){
        e.preventDefault();
        if($("shop-modal").hidden)openShop();else closeShop();
        return;
      }
      if(!$("shop-modal").hidden)return;
      if(running&&["w","a","s","d"," ","shift","arrowup","arrowdown","arrowleft","arrowright","e"].includes(k))e.preventDefault();
      if(k==="e"&&!e.repeat)beginClimb();
      keys[k]=true;
      if(k===" "&&!e.repeat&&running&&gameMode==="snow"&&snowRushJumpArmed&&!snowRushJumping){snowRushJumping=true;snowRushJumpArmed=false;snowRushJumpStart=performance.now();playJumpSound();}
      if(k===" "&&!e.repeat&&running&&gameMode!=="runner"&&gameMode!=="snow"&&!climbAction){
        jumpBufferedUntil=performance.now()+140;
        if(grounded||performance.now()<coyoteUntil){
          vy=CONFIG.jumpVelocity*(performance.now()<boostUntil?1.4:1);
          grounded=false;jumpBufferedUntil=0;landingClock=0;playJumpSound();
        }
      }
    });
    document.addEventListener("keyup",e=>{const k=e.key.toLowerCase();keys[k]=false;if(k===" "){runnerJumpArmed=true;snowRushJumpArmed=true;}});
    const pad=$("touch-joystick"),stick=$("touch-stick"),base=$("touch-base");
    let stickPointer=null;
    const updateStick=e=>{
      const rect=base.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
      const max=rect.width*.34,dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),scale=len>max?max/len:1;
      stick.style.transform="translate("+dx*scale+"px,"+dy*scale+"px)";
      const nx=dx/max,ny=dy/max;
      keys.a=nx<-.22;keys.d=nx>.22;keys.w=ny<-.22;keys.s=ny>.22;
    };
    base.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();stickPointer=e.pointerId;base.setPointerCapture(e.pointerId);updateStick(e);});
    base.addEventListener("pointermove",e=>{if(e.pointerId===stickPointer){e.preventDefault();updateStick(e);}});
    const releaseStick=e=>{if(!e||e.pointerId===stickPointer){stickPointer=null;stick.style.transform="translate(0,0)";keys.w=keys.a=keys.s=keys.d=false;}};
    base.addEventListener("pointerup",releaseStick);base.addEventListener("pointercancel",releaseStick);
    const holdButton=(id,key)=>{const el=$(id);el.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();el.setPointerCapture(e.pointerId);keys[key]=true;if(key==="shift"&&gameMode==="car")keys.w=true;if(key===" "&&running&&gameMode==="snow"&&snowRushJumpArmed&&!snowRushJumping){snowRushJumping=true;snowRushJumpArmed=false;snowRushJumpStart=performance.now();playJumpSound();}if(key===" "&&running&&gameMode!=="runner"&&gameMode!=="snow"&&gameMode!=="car"&&!climbAction){jumpBufferedUntil=performance.now()+160;if(grounded||performance.now()<coyoteUntil){vy=CONFIG.jumpVelocity*(performance.now()<boostUntil?1.4:1);grounded=false;jumpBufferedUntil=0;playJumpSound();}}if(key===" "&&gameMode==="runner"&&runnerJumpArmed&&!runnerJumping&&runnerJumpCooldown<=0){runnerJumping=true;runnerJumpStart=performance.now();runnerJumpCooldown=.72;runnerJumpArmed=false;playJumpSound();}});const release=()=>{keys[key]=false;if(key==="shift"&&gameMode==="car")keys.w=false;if(key===" "){runnerJumpArmed=true;snowRushJumpArmed=true;}};el.addEventListener("pointerup",release);el.addEventListener("pointercancel",release);el.addEventListener("lostpointercapture",release);};
    holdButton("touch-jump"," ");holdButton("touch-sprint","shift");
    $("touch-climb").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();beginClimb();});
    $("touch-shop").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();openShop();});
    if(!isTouchDevice())pad.hidden=true;
    window.addEventListener("blur",()=>{Object.keys(keys).forEach(k=>keys[k]=false);});
    window.addEventListener("resize",resizeRenderer);
  }
  function resizeRenderer(){if(!renderer||!camera)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  function init(){
    if(!window.THREE){error("Three.js konnte nicht geladen werden. Prüfe deine Internetverbindung.");return;}
    THREE=window.THREE;
    try{buildWorld();resizeRenderer();resetGame();camera.position.set(0,4,9);camera.lookAt(0,1,0);bindControls();applySkin(selectedSkin);updateShopUI();loading.hidden=true;overlay.hidden=false;say("Welt bereit. Drücke E an einer erreichbaren Felskante.");previousTime=performance.now();requestAnimationFrame(gameLoop);}
    catch(e){error(e&&e.message?e.message:"Unbekannter Fehler beim Aufbau der Spielwelt.");}
  }
  function boot(){
    if(window.THREE)init();
    else{let tries=0;const timer=setInterval(()=>{if(window.THREE){clearInterval(timer);init();}else if(++tries>240){clearInterval(timer);error("Three.js konnte nicht geladen werden. Bitte Internetverbindung prüfen.");}},50);}
  }
  boot();
})();
const $ = (s) => document.querySelector(s);
const starCount = $('#star-count');
const levelEl = $('#level');
const parentStars = $('#parent-stars');
const parentLevel = $('#parent-level');
const guideMessage = $('#guide-message');
const nurButton = $('#nur-hotspot');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let stars = Number(localStorage.getItem('nur-stars') || 0);
let voiceEnabled = false;
let currentLetter = 'A';
let answer = '';
let sceneReady = false;

function levelFor(value){ return Math.floor(value / 5) + 1; }
function renderProgress(){
  starCount.textContent = stars;
  const level = 'Level ' + levelFor(stars);
  levelEl.textContent = level;
  parentStars.textContent = stars;
  parentLevel.textContent = level;
}
function say(text){
  guideMessage.textContent = text;
  if(!voiceEnabled || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = .9;
  utterance.pitch = 1.3;
  const voices = window.speechSynthesis.getVoices();
  const preferred = voices.find(v => /en-GB/i.test(v.lang) && /female|serena|susan|hazel/i.test(v.name))
    || voices.find(v => /en-GB/i.test(v.lang));
  if(preferred) utterance.voice = preferred;
  window.speechSynthesis.speak(utterance);
}
function react(kind, message){
  say(message);
  nurButton.classList.remove('hop','wobble');
  void nurButton.offsetWidth;
  nurButton.classList.add(kind === 'right' ? 'hop' : 'wobble');
  if(kind === 'right') burstStars();
}
function burstStars(){
  if(reducedMotion) return;
  const layer = $('#celebration');
  const rect = nurButton.getBoundingClientRect();
  for(let i=0;i<7;i++){
    const node = document.createElement('span');
    node.className = 'star-pop';
    node.textContent = '★';
    node.style.left = (rect.left + rect.width/2 + (Math.random()*100-50))+'px';
    node.style.top = (rect.top + rect.height/2)+'px';
    node.style.color = ['#d6a33d','#d58fa0','#8db8a1','#9e91c5'][i%4];
    layer.append(node);
    setTimeout(()=>node.remove(),900);
  }
}
function earnStar(){
  stars += 1;
  localStorage.setItem('nur-stars', String(stars));
  renderProgress();
}
function pickLetter(){
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const index = alphabet.indexOf(currentLetter);
  currentLetter = alphabet[(index + 1) % alphabet.length];
  answer = currentLetter;
  const choices = new Set([answer]);
  while(choices.size < 3) choices.add(alphabet[Math.floor(Math.random()*alphabet.length)]);
  const shuffled = [...choices].sort(()=>Math.random()-.5);
  $('#letter-display').textContent = answer;
  $('#letter-prompt').textContent = 'Can you find the letter ' + answer + '?';
  $('#letter-feedback').textContent = 'You can do it. Take your time!';
  const container = $('#letter-answers');
  container.replaceChildren();
  shuffled.forEach(letter=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer-button';
    button.textContent = letter;
    button.setAttribute('aria-label','Choose letter '+letter);
    button.addEventListener('click',()=>{
      if(letter === answer){
        $('#letter-feedback').textContent = 'Wonderful! You found ' + answer + '!';
        earnStar();
        react('right','Wonderful! You found the letter '+answer+'. You earned a star!');
        [...container.children].forEach(b=>b.disabled=true);
      }else{
        $('#letter-feedback').textContent = 'Good try! Have another look.';
        react('wrong','Lovely try. Let’s look once more. You can do it!');
      }
    });
    container.append(button);
  });
}
$('#letter-panel').hidden = true;
$('.letter-card').addEventListener('click',()=>{
  $('#letter-panel').hidden=false;
  $('#letter-panel').scrollIntoView({behavior:reducedMotion?'auto':'smooth',block:'center'});
  pickLetter();
  say('Welcome to Letter Land. Find the matching letter.');
});
$('#close-game').addEventListener('click',()=>{$('#letter-panel').hidden=true;});
$('#next-letter').addEventListener('click',pickLetter);
$('#sound-toggle').addEventListener('click',()=>{
  voiceEnabled=!voiceEnabled;
  $('#sound-toggle').textContent=voiceEnabled?'Voice on':'Voice off';
  $('#sound-toggle').setAttribute('aria-pressed',String(voiceEnabled));
  $('#sound-toggle').setAttribute('aria-label',voiceEnabled?'Turn voice hints off':'Turn voice hints on');
  if(!voiceEnabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  if(voiceEnabled) say('Voice hints are on. You can turn them off any time.');
});
$('#guide-tip').addEventListener('click',()=>{
  const hints=['Every letter has its own shape. Look closely!','Take your time. Learning is not a race.','You can ask a grown-up to play along.'];
  say(hints[Math.floor(Math.random()*hints.length)]);
});
nurButton.addEventListener('click',()=>react('right','Assalamu alaikum, little explorer! I’m Nur. Shall we play?'));
$('#parent-open').addEventListener('click',()=>{
  $('#gate-feedback').textContent='';
  $('#gate-answer').value='';
  $('#parent-gate').showModal();
  $('#gate-answer').focus();
});
$('#gate-cancel').addEventListener('click',()=>$('#parent-gate').close());
$('#gate-form').addEventListener('submit',(event)=>{
  event.preventDefault();
  if($('#gate-answer').value.trim()==='5'){
    $('#parent-gate').close();
    $('#parent-panel').hidden=false;
    $('#parent-panel').scrollIntoView({behavior:reducedMotion?'auto':'smooth',block:'nearest'});
  }else{
    $('#gate-feedback').textContent='That answer did not match. Try again, grown-up.';
    $('#gate-answer').select();
  }
});
$('#reset-progress').addEventListener('click',()=>{
  if(window.confirm('Reset all learning stars on this device?')){
    stars=0;localStorage.removeItem('nur-stars');renderProgress();say('A fresh little meadow. Let’s learn together!');
  }
});
renderProgress();

// A lightweight meadow scene: one low-poly terrain mesh, cloud sprites and a
// camera-facing Nur sprite. The DOM illustration remains the accessible fallback.
async function buildMeadow(){
  const host=$('#hero-scene');
  if(!host || reducedMotion || !('WebGLRenderingContext' in window)) return;
  try{
    const THREE = await import('three');
    const renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.25));
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.domElement.id='three-host';
    renderer.domElement.setAttribute('aria-hidden','true');
    host.prepend(renderer.domElement);
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(38,host.clientWidth/host.clientHeight,.1,80);
    camera.position.set(0,3.5,10);camera.lookAt(0,.2,0);
    const hemi=new THREE.HemisphereLight(0xffffff,0xc7d7c9,2.1);scene.add(hemi);
    const sun=new THREE.DirectionalLight(0xfff2d9,1.4);sun.position.set(-3,7,5);scene.add(sun);
    const groundGeometry=new THREE.PlaneGeometry(18,12,24,14);
    const pos=groundGeometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i);
      pos.setZ(i,Math.sin(x*.65)*.22+Math.cos(y*.8)*.13);
    }
    groundGeometry.computeVertexNormals();
    const ground=new THREE.Mesh(groundGeometry,new THREE.MeshLambertMaterial({color:0xcfe3d6,flatShading:true}));
    ground.rotation.x=-Math.PI/2;ground.position.set(0,-1.1,-1.5);scene.add(ground);
    const hillMat=new THREE.MeshLambertMaterial({color:0xb9d8c5,flatShading:true});
    for(let i=0;i<4;i++){
      const hill=new THREE.Mesh(new THREE.IcosahedronGeometry(2.1,1),hillMat);
      hill.scale.set(1.7,.42,.7);hill.position.set((i-1.5)*3.5,-.65,-2.2-(i%2)*.5);scene.add(hill);
    }
    const cloudMat=new THREE.MeshLambertMaterial({color:0xffffff});
    const clouds=[];
    for(let i=0;i<4;i++){
      const group=new THREE.Group();
      for(let j=0;j<3;j++){
        const puff=new THREE.Mesh(new THREE.SphereGeometry(.38+j*.04,8,6),cloudMat);
        puff.position.set((j-1)*.36,Math.sin(j)*.12,0);group.add(puff);
      }
      group.position.set(-5+i*3.2,2.3+(i%2)*.65,-2);scene.add(group);clouds.push(group);
    }
    const nurTexture=new THREE.TextureLoader().load('./assets/nur.svg',()=>{nurTexture.colorSpace=THREE.SRGBColorSpace;});
    const nurMat=new THREE.SpriteMaterial({map:nurTexture,transparent:true});
    const nur=new THREE.Sprite(nurMat);nur.scale.set(2.35,2.35,1);nur.position.set(2.2,.2,1.1);scene.add(nur);
    const starGroup=new THREE.Group();scene.add(starGroup);
    const starMat=new THREE.MeshBasicMaterial({color:0xf7d77e});
    const starGeo=new THREE.OctahedronGeometry(.12,0);
    const particles=[];
    const pointer=new THREE.Vector2();
    host.addEventListener('pointermove',e=>{
      const r=host.getBoundingClientRect();
      pointer.x=((e.clientX-r.left)/r.width)*2-1;
      pointer.y=-((e.clientY-r.top)/r.height)*2+1;
      nur.position.x=2.2+pointer.x*.35;nur.material.rotation=pointer.x*.08;
    },{passive:true});
    host.addEventListener('click',()=>{
      for(let i=0;i<9;i++){
        const p=new THREE.Mesh(starGeo,starMat);p.position.copy(nur.position);
        p.userData.v=new THREE.Vector3((Math.random()-.5)*.12,Math.random()*.13+.04,(Math.random()-.5)*.08);
        scene.add(p);particles.push(p);
      }
    },{passive:true});
    let frame=0,raf=0;
    const animate=()=>{
      raf=requestAnimationFrame(animate);frame++;
      clouds.forEach((c,i)=>{c.position.x+=.0015*(i%2?1:-1);if(c.position.x>6)c.position.x=-6;if(c.position.x< -6)c.position.x=6;});
      nur.position.y=.18+Math.sin(frame*.035)*.055;
      particles.forEach((p,i)=>{p.position.add(p.userData.v);p.userData.v.y-=.002;if(p.position.y<-.9){scene.remove(p);particles.splice(i,1);}});
      renderer.render(scene,camera);
    };
    const resize=new ResizeObserver(()=>{
      const w=host.clientWidth,h=host.clientHeight;
      camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    });resize.observe(host);
    animate();sceneReady=true;
    window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);resize.disconnect();renderer.dispose();},{once:true});
  }catch(error){console.warn('3D meadow fallback active',error);}
}
buildMeadow();

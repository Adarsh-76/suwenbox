import { AmbientLight, DirectionalLight, Group, Mesh, MeshPhysicalMaterial, SphereGeometry, ExtrudeGeometry, TextureLoader, ShaderMaterial, Vector3, CanvasTexture, PMREMGenerator, Scene, BoxGeometry, MeshBasicMaterial, BackSide, CatmullRomCurve3, TubeGeometry, SRGBColorSpace, type Texture, type Shape, type WebGLRenderer } from 'three'

/** All textures are local NASA composites; arcs are illustrative, never scan data. */
export function createObjects(renderer: WebGLRenderer, shape: Shape, mobile: boolean) {
  const root = new Group(), earth = new Group()
  root.add(earth)
  const textures: Texture[] = []
  let dead = false
  const loader = new TextureLoader()
  function texture(name: string) {
    const t = loader.load(`/art/earth/${name}-${mobile ? 1024 : 2048}.webp`, loaded => { if(dead) loaded.dispose() })
    textures.push(t); return t
  }
  const day = texture('day'), night = texture('night'), cloudsMap = texture('clouds')
  day.colorSpace = SRGBColorSpace
  const sun = new Vector3(-.8,.4,1).normalize()
  const globeMaterial = new ShaderMaterial({ transparent:true, uniforms:{ day:{value:day}, night:{value:night}, sun:{value:sun}, opacity:{value:0} }, vertexShader:`varying vec2 vUv; varying vec3 n; void main(){vUv=uv;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`uniform sampler2D day; uniform sampler2D night; uniform vec3 sun; uniform float opacity; varying vec2 vUv; varying vec3 n; void main(){float d=dot(normalize(n),sun);float lit=smoothstep(-.15,.25,d);vec3 land=texture2D(day,vUv).rgb;float gray=dot(land,vec3(.2126,.7152,.0722));vec3 silver=mix(vec3(gray),land,.12);float cities=texture2D(night,vUv).r;vec3 color=silver*(.08+.92*max(d,0.))+vec3(.84,.58,.38)*cities*(1.-lit)*.9;gl_FragColor=vec4(color,opacity);}` })
  const sphere = new SphereGeometry(1.95,mobile?48:96,mobile?32:64)
  earth.add(new Mesh(sphere,globeMaterial))
  const cloudMaterial = new MeshPhysicalMaterial({color:'#D6D4CE',alphaMap:cloudsMap,transparent:true,opacity:0,depthWrite:false,roughness:1})
  const cloud = new Mesh(new SphereGeometry(1.975,48,32),cloudMaterial);earth.add(cloud)
  const atmosphereMaterial = new ShaderMaterial({side:BackSide,transparent:true,depthWrite:false,uniforms:{opacity:{value:0}},vertexShader:`varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,fragmentShader:`uniform float opacity; varying vec3 n; varying vec3 v; void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),3.);gl_FragColor=vec4(.72,.74,.76,rim*.16*opacity);}`})
  earth.add(new Mesh(new SphereGeometry(2.015,48,32),atmosphereMaterial))
  const arcMaterial = new MeshBasicMaterial({color:'#D79462',transparent:true,opacity:0,depthWrite:false})
  const geo=(lat:number,lon:number)=>{const p=lat*Math.PI/180,t=(lon+180)*Math.PI/180;return new Vector3(-Math.cos(t)*Math.cos(p),Math.sin(p),Math.sin(t)*Math.cos(p)).multiplyScalar(2)}
  for(const [a,b] of [[[51.5,-.1],[40.7,-74]],[[51.5,-.1],[28.6,77.2]],[[28.6,77.2],[35.7,139.7]]]) {
    const start=geo(a[0],a[1]),end=geo(b[0],b[1]);const mid=start.clone().add(end).normalize().multiplyScalar(2.5)
    earth.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([start,mid,end]),48,.008,5,false),arcMaterial))
  }
  const brush=document.createElement('canvas');brush.width=256;brush.height=256
  const ctx=brush.getContext('2d')!;ctx.fillStyle='#888';ctx.fillRect(0,0,256,256)
  for(let y=0;y<256;y++){const v=115+Math.round(18*Math.sin(y*17.31));ctx.fillStyle=`rgb(${v},${v},${v})`;ctx.fillRect(0,y,256,1)}
  const brushMap=new CanvasTexture(brush);textures.push(brushMap)
  const studio=new Scene();studio.add(new Mesh(new SphereGeometry(12,24,16),new MeshBasicMaterial({color:'#555555',side:BackSide})))
  for(const [x,y,z] of [[-4,3,2],[4,1,1],[0,5,-3]]) { const panel=new Mesh(new BoxGeometry(2,6,.1),new MeshBasicMaterial({color:'#F2EFE8'}));panel.position.set(x,y,z);panel.lookAt(0,0,0);studio.add(panel) }
  const pmrem=new PMREMGenerator(renderer), environment=pmrem.fromScene(studio,.1)
  studio.traverse(o=>{if(o instanceof Mesh){o.geometry.dispose();(o.material as MeshBasicMaterial).dispose()}});pmrem.dispose()
  const metal=new MeshPhysicalMaterial({color:'#B9BAB7',metalness:.92,roughness:.32,roughnessMap:brushMap,bumpMap:brushMap,bumpScale:.008,envMap:environment.texture,envMapIntensity:1.3,transparent:true,opacity:0})
  const shield=new Mesh(new ExtrudeGeometry(shape,{depth:.22,bevelEnabled:true,bevelSegments:4,steps:1,bevelSize:.09,bevelThickness:.09,curveSegments:mobile?16:32}),metal)
  shield.position.z=-.15;root.add(shield)
  root.add(new AmbientLight('#F2EFE8',.65));const key=new DirectionalLight('#F2EFE8',3);key.position.set(-4,5,6);root.add(key)
  const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  return {root,update(p:number,time:number){const globe=smooth(.35,.9,p)*(1-smooth(2.1,2.65,p)), titanium=smooth(2.35,2.95,p)*(1-smooth(3.2,3.95,p));earth.visible=globe>.001;shield.visible=titanium>.001;globeMaterial.uniforms.opacity.value=globe;cloudMaterial.opacity=globe*.48;atmosphereMaterial.uniforms.opacity.value=globe;arcMaterial.opacity=globe*.55*smooth(.9,1.5,p);metal.opacity=titanium;earth.rotation.y=time*.000025+.35;earth.rotation.z=.12;cloud.rotation.y=time*.000004;shield.rotation.y=-.2+Math.sin(p)*.2;return Math.max(globe,titanium)},dispose(){dead=true;root.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose()});for(const m of [globeMaterial,cloudMaterial,atmosphereMaterial,arcMaterial,metal])m.dispose();textures.forEach(t=>t.dispose());environment.dispose()} }
}

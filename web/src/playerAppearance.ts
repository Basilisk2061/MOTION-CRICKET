import { Color, MeshStandardMaterial, type Object3D, type SkinnedMesh, type Texture } from 'three'

const skin = ['#efbf9c', '#dfa67e', '#c98b63', '#ab704e', '#8d573b', '#69432f']
const hair = ['#171211', '#302017', '#503222']
const naturalSkin = new Color('#cc8b65')
const cache = new WeakMap<MeshStandardMaterial, Map<number, MeshStandardMaterial>>()

export function applyPlayerAppearance(model: Object3D, id: number, uniformMask: Texture) {
  const body = model.getObjectByName('CricketBody') as SkinnedMesh
  const base = body.material as MeshStandardMaterial
  let variants = cache.get(base)
  if (!variants) cache.set(base, variants = new Map())
  const key = id % 18
  let material = variants.get(key)
  if (!material) {
    material = base.clone()
    const tone = new Color(skin[id % skin.length])
    const tint = new Color(hair[Math.floor(id / 6) % hair.length])
    material.onBeforeCompile = shader => {
      shader.uniforms.playerSkin = { value: tone }
      shader.uniforms.baseSkin = { value: naturalSkin }
      shader.uniforms.playerHair = { value: tint }
      shader.uniforms.playerUniformMask = { value: uniformMask }
      shader.vertexShader = 'varying vec3 appearancePosition;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nappearancePosition = position;')
      shader.fragmentShader = `
        varying vec3 appearancePosition;
        uniform vec3 playerSkin, baseSkin, playerHair;
        uniform sampler2D playerUniformMask;
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 c = diffuseColor.rgb;
        vec3 p = appearancePosition;
        vec3 uniformChannels = texture2D(playerUniformMask, vMapUv).rgb;
        float uncovered = 1. - step(.004, max(uniformChannels.r, max(uniformChannels.g, uniformChannels.b)));
        // Use relative chroma so baked highlights and shadows receive the same tint.
        float headAndNeck = smoothstep(.57,.63,p.y) * (1.-smoothstep(.13,.17,abs(p.x)));
        float armsAndHands = smoothstep(.34,.40,abs(p.x)) * step(.25,p.y)*(1.-step(.62,p.y));
        vec2 warmth = vec2(c.r-c.b,c.r-c.g)/max(c.r,.001);
        float skinPigment = smoothstep(.13,.27,warmth.x) * smoothstep(.055,.13,warmth.y);
        // The original atlas has darker brows and eyes and redder lip pigment.
        float lipRegion = (1.-smoothstep(.72,1.12,length((p.xy-vec2(0.,.702))/vec2(.040,.016))))
          * smoothstep(.06,.082,p.z);
        float lipPigment = smoothstep(.37,.52,warmth.y);
        float skinMask = uncovered * max(headAndNeck,armsAndHands) * skinPigment
          * smoothstep(.032,.085,c.r) * (1.-lipRegion*lipPigment);
        diffuseColor.rgb *= mix(vec3(1.),playerSkin/baseSkin,skinMask);
        float scalp = smoothstep(.782,.813,p.y + .35*max(0.,-p.z));
        float hairMask = uncovered*step(.74,p.y)*scalp*(1.-smoothstep(.022,.092,max(c.r,max(c.g,c.b))));
        vec3 hairTone = playerHair*(.75+min(c.r*15.,.8));
        diffuseColor.rgb = mix(diffuseColor.rgb,hairTone,hairMask);
      `)
    }
    material.customProgramCacheKey = () => 'cricket-player-appearance'
    variants.set(key, material)
  }
  body.material = material
}

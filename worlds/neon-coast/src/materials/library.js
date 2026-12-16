import * as THREE from 'three';
import { M } from './factory.js';

/** @typedef {import('./factory.js').MatOpts} MatOpts */

/**
 * The world's material library. Call once, after `bindTextures`, at the point the prototype
 * made them: material ids follow creation order, and three.js sorts draws by them.
 * @param {Record<string, THREE.Texture>} TX the procedural textures
 */
export function makeMaterials(TX){
  /** @param {THREE.ColorRepresentation} c @param {MatOpts} [o] */
  const stucco=(c,o={})=>M({map:TX.stucco,tile:3,color:c,bump:0.5,...o});
  const MAT={
    asphalt:M({map:TX.asphalt,tile:4,wet:1,gloss:0.04,bump:1.2}), paint:M({color:'#d8d4dc',wet:1,decal:1}), paintY:M({color:'#e8c860',wet:1,decal:1}),
    walk:M({map:TX.walk,tile:3,wet:1,bump:0.8}), curb:M({map:TX.walk,tile:2,color:'#e6dede',wet:1}), grassTop:M({map:TX.grass,tile:3}),
    terrain:M({terrain:1,map:TX.pave,map2:TX.sand,map3:TX.grass,wet:1,bump:1}),
    planks:M({map:TX.planks,tile:4,wet:1,bump:1.4}), wood:M({map:TX.planks,tile:2,color:'#a58a78',bump:1}),
    roof:M({map:TX.gravel,tile:4,color:'#a49cb0',wet:1,bump:1}), trim:stucco('#f6efe2'), white:stucco('#f4f0ea'),
    wMint:stucco('#9fe3c9'), wPeach:stucco('#ffc4a3'), wLilac:stucco('#c9a7eb'), wCream:stucco('#f3e9d2'), wPink:stucco('#ff8cc0'), wBlush:stucco('#f7b8d2'), wTeal:stucco('#7fd8cc'), wSand:stucco('#e9d4b4'),
    sTeal:stucco('#1fd1c1'), sMag:stucco('#ff2e97'), sViolet:stucco('#5a2bc0'), sOrange:stucco('#ff8a3d'), sYellow:stucco('#ffd166'),
    finDark:M({color:'#2a1f33'}), canopyUnder:M({color:'#f4e6d8'}),
    metal:M({map:TX.metal,tile:1,gloss:0.3,shin:30,metal:1,rough:0.42}), darkMetal:M({map:TX.metal,tile:1,color:'#4a4656',gloss:0.2}), rail:M({map:TX.metal,color:'#f0f0f4',gloss:0.3}),
    chrome:M({map:TX.metal,color:'#d8dce4',env:0.7,gloss:0.8,shin:60,metal:1,rough:0.14}), glassDark:M({color:'#121620',env:0.8,gloss:1,shin:80,rough:0.06}),
    tire:M({color:'#1a1a1e'}), seat:M({color:'#f0e2cc'}), conc:M({map:TX.conc,tile:3,wet:1,bump:0.8}), concCeil:M({map:TX.conc,tile:3,color:'#c8c8d0'}),
    shutter:M({map:TX.shutter,tile:[1.5,1],color:'#c8c4d0'}), door:M({map:TX.door,tile:[1,2.1]}),
    windows:M({map:TX.window,windows:1}), tower:M({map:TX.conc,tower:1,color:'#b8b4c8'}), towerDeco:M({map:TX.stucco,tower:1,color:'#e8dcc8'}),
    trunk:M({map:TX.trunk,tile:[0.8,1.6],sway:1,bump:1.2}), frond:M({map:TX.frond,alphaTest:0.5,sway:1,twoSided:1,side:THREE.DoubleSide}),
    scrub:M({map:TX.foliage,alphaTest:0.5,twoSided:1,side:THREE.DoubleSide}),
    lgStripes:M({map:TX.lgStripes,tile:[1.6,2]}), roofPink:stucco('#ff8fb8'),
    awnPink:M({map:TX.awnPink,tile:[1.6,1],twoSided:1,side:THREE.DoubleSide,wet:1}), awnTeal:M({map:TX.awnTeal,tile:[1.6,1],twoSided:1,side:THREE.DoubleSide,wet:1}), awnMint:M({map:TX.awnMint,tile:[1.6,1],twoSided:1,side:THREE.DoubleSide,wet:1}),
    // interiors
    carpet:M({map:TX.carpet,tile:1.4,interior:1,bump:0.6}), paper:M({map:TX.paper,tile:[1.2,1.2],interior:1}), ceil:M({map:TX.conc,tile:3,color:'#f2ece6',interior:1}),
    rattan:M({map:TX.rattan,tile:0.6,interior:1,bump:1}), linen:M({color:'#f4efe8',interior:1}), cover:M({map:TX.spread,tile:0.9,interior:1,bump:0.3}), intTrim:stucco('#f6efe2',{interior:1}),
    beige:M({color:'#d8ccb4',interior:1,gloss:0.2}), intWood:M({map:TX.planks,tile:2,color:'#8a6a58',interior:1}), intGlass:M({color:'#203040',interior:1,env:0.4,opacity:0.25}),
    checker:M({map:TX.checker,tile:1.2,interior:1,gloss:0.4,shin:40,rough:0.2,ssr:0.9}), arcWall:M({map:TX.stucco,tile:3,color:'#3a2450',interior:1}), arcCeil:M({color:'#1e1628',interior:1}),
    cabBlack:M({map:TX.metal,color:'#24202c',interior:1,gloss:0.3,rough:0.38}), cabPurple:M({map:TX.metal,color:'#4a2470',interior:1,gloss:0.3}), cabTeal:M({map:TX.metal,color:'#155a60',interior:1,gloss:0.3}),
    art:M({map:TX.art,interior:1}), intMetal:M({map:TX.metal,color:'#c8ccd4',interior:1,gloss:0.5,metal:1,rough:0.32}), plant:M({map:TX.foliage,alphaTest:0.5,twoSided:1,side:THREE.DoubleSide,interior:1}),
    curtain:M({curtain:1,color:'#ffe8f0',opacity:0.5,twoSided:1,side:THREE.DoubleSide,interior:1}), clearGlass:M({color:'#a0c8d8',env:0.6,opacity:0.16,side:THREE.DoubleSide}),
    scenic:M({map:TX.scenic}),
    panel:M({map:TX.panel,tile:[1.6,1.6],interior:1,bump:0.8,gloss:0.15}), barTop:M({map:TX.panel,tile:[2,2],color:'#5a3a2a',interior:1,gloss:0.9,shin:60,env:0.35,rough:0.16,ssr:0.6}),
    vinyl:M({map:TX.metal,color:'#b8202c',interior:1,gloss:0.6,shin:40,rough:0.34}), tile:M({map:TX.tile,tile:0.8,interior:1,gloss:0.5,shin:50,rough:0.18,bump:0.6,ssr:0.5}),
    rim:M({map:TX.rim,gloss:0.8,shin:60,env:0.4,metal:1,rough:0.22}), mirror:M({color:'#aab4be',interior:1,env:0.5,gloss:1,shin:90,rough:0.2}),
  };
  /** @type {Record<string, string>} */
  const PAINTS={white:'#ece8e4',teal:'#1aa6a0',pink:'#ff4fa0',yellow:'#ffc94a',black:'#1c1a22',cream:'#efe0c0',violet:'#6a3cc8',red:'#d0303c'};
  const CARMAT=/** @type {Record<string, THREE.ShaderMaterial>} */ ({});for(const k in PAINTS)CARMAT[k]=M({map:TX.metal,color:PAINTS[k],gloss:0.7,shin:50,env:0.5,rough:0.2,spec:1.4});
  // per-frame emissive materials
  /** @type {Record<string, THREE.ShaderMaterial>} more are added as the world is built */
  const DYN={
    headA:M({color:'#000000',unlit:1}), headB:M({color:'#000000',unlit:1}), headWarm:M({color:'#000000',unlit:1}),
    lobby:M({map:TX.lobby,color:'#000000',unlit:1,tile:[6,2.9]}), kioskIn:M({map:TX.kioskIn,color:'#000000',unlit:1,tile:[3.4,1.2]}),
    fluoro:M({color:'#000000',unlit:1}), fluoroBad:M({color:'#000000',unlit:1}), lamp:M({color:'#000000',unlit:1}), tvBox:M({color:'#000000',unlit:1}),
    headlight:M({color:'#30302c',emissive:'#18160f'}), tail:M({color:'#300808',emissive:'#5a0a10'}), headOn:M({color:'#000000',unlit:1}), tailOn:M({color:'#000000',unlit:1}),
    ad:M({map:TX.ad,color:'#000000',unlit:1,tile:[1.2,1.8]}), billboard:M({map:TX.billboard,color:'#000000',unlit:1,tile:[3,1]}),
    motel:M({map:TX.motel,color:'#000000',unlit:1,tile:[4.4,4]}), phone:M({color:'#000000',unlit:1}), ice:M({color:'#000000',unlit:1}),
  };
  return {MAT,PAINTS,CARMAT,DYN};
}

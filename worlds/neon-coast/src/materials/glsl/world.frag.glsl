uniform sampler2D uMap; uniform vec3 uColor; uniform vec3 uEmissive;
uniform float uAffine; uniform float uAlphaTest; uniform float uWet; uniform float uWetable;
uniform float uInterior; uniform float uTwoSided; uniform float uUnlit; uniform float uGloss; uniform float uShin; uniform float uOpacity; uniform float uEnv; uniform float uBump;
uniform float uRough; uniform float uMetal; uniform float uSpec; uniform float uSSRk; uniform float uDetail; uniform float uPBR; uniform float uSSROn; uniform float uDetailOn;
uniform sampler2D uNMap; uniform sampler2D uDetailMap;
uniform sampler2DShadow uShadowMap; uniform mat4 uShadowMats[3]; uniform vec4 uCasInfo[3]; uniform float uCasN; uniform float uShadowOn; uniform vec2 uShadowTex; uniform float uShadowTile;
uniform float uShadowPass; uniform float uBumpOn; uniform float uRainAmt; uniform float uPudK;
#ifdef TERRAIN
uniform sampler2D uMap2; uniform sampler2D uMap3; uniform sampler2D uNMap2; uniform sampler2D uNMap3; varying vec3 vW;
#endif
#ifdef WINDOWS
varying vec3 vEm;
#endif
#ifdef TOWER
varying vec4 vTw; uniform float uLitFrac;
#endif
varying vec2 vUv; varying vec3 vAff; varying vec3 vWP; varying vec3 vN; varying vec3 vLv; varying vec3 vSv; varying vec3 vAmb; varying float vKey;
vec3 casP(vec3 wp,vec3 n,int i){ vec4 sc=uShadowMats[i]*vec4(wp+n*uCasInfo[i].x,1.); return sc.xyz/sc.w*0.5+0.5; }
float pcf(vec3 p,int i){
  vec2 m=vec2(1.6*uShadowTile); vec2 q=clamp(p.xy,m,1.-m); q.x=(q.x+float(i))/3.;
  float z=p.z-uCasInfo[i].y, s=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) s+=texture2D(uShadowMap,vec3(q+vec2(float(x),float(y))*uShadowTex,z));
  return s/9.;
}
float shadowAt(vec3 wp,vec3 n){
  if(uShadowOn<0.001) return 1.;
  for(int i=0;i<3;i++){
    if(float(i)>=uCasN) break;
    vec3 p=casP(wp,n,i); vec2 e2=min(p.xy,1.-p.xy); float e=min(e2.x,e2.y);
    if(e>0.004&&p.z<1.){
      float s=pcf(p,i);
      if(float(i+1)<uCasN){ if(e<0.1) s=mix(pcf(casP(wp,n,i+1),i+1),s,smoothstep(0.004,0.1,e)); }
      else s=mix(1.,s,smoothstep(0.004,0.08,e));
      return 1.-(1.-s)*uShadowOn;
    }
  }
  return 1.;
}
mat3 cotan(vec3 N,vec3 p,vec2 uv){
  vec3 dp1=dFdx(p),dp2=dFdy(p); vec2 du1=dFdx(uv),du2=dFdy(uv);
  vec3 a=cross(dp2,N),b=cross(N,dp1); vec3 T=a*du1.x+b*du2.x, B=a*du1.y+b*du2.y;
  float m=max(dot(T,T),dot(B,B)); if(m<1e-24) return mat3(vec3(0.),vec3(0.),N);
  float im=inversesqrt(m); return mat3(T*im,B*im,N);
}
vec2 ripple(vec2 p){
  vec2 g=vec2(0.); vec2 ci=floor(p);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 c=ci+vec2(float(i),float(j)); float h=hash12(c);
    vec2 d=p-(c+vec2(hash12(c+3.1),hash12(c+7.7))); float r=length(d);
    float ph=fract(uT*uPudK+h), rr=ph*0.85, w=(1.-ph)*(1.-smoothstep(0.,0.1,abs(r-rr)));
    g+=d/max(r,1e-3)*w*sin((r-rr)*50.);
  }
  return g;
}
void main(){
  vec2 uv=mix(vUv,vAff.xy/vAff.z,uAffine);
  #ifdef TERRAIN
  vec3 w=vW/max(vW.x+vW.y+vW.z,1e-3); vec2 u1=uv*0.25,u2=uv*0.17,u3=uv*0.2;
  vec4 tx=texture2D(uMap,u1)*w.x+texture2D(uMap2,u2)*w.y+texture2D(uMap3,u3)*w.z;
  float sandWet=w.y*(1.-smoothstep(0.03,0.34,vWP.y));
  #else
  vec4 tx=texture2D(uMap,uv);
  float sandWet=0.;
  #endif
  if(tx.a<uAlphaTest) discard;
  if(uShadowPass>0.5){ gl_FragColor=vec4(1.); return; }
  vec3 n0=normalize(vN); if(uTwoSided>0.5&&!gl_FrontFacing) n0=-n0;
  vec3 n=n0; float hgt=0.5;
  #if !defined(WINDOWS) && !defined(TOWER)
  if(uBump*uBumpOn>0.){
    mat3 TBN=cotan(n0,vWP,uv);
    #ifdef TERRAIN
    vec4 nm4=texture2D(uNMap,u1)*w.x+texture2D(uNMap2,u2)*w.y+texture2D(uNMap3,u3)*w.z;
    #else
    vec4 nm4=texture2D(uNMap,uv);
    #endif
    vec3 nm=nm4.xyz*2.-1.; hgt=nm4.a;
    vec2 dn=(texture2D(uDetailMap,uv*7.31).xy*2.-1.)*uDetail*uDetailOn;
    nm.xy=nm.xy*uBump*uBumpOn+dn;
    n=normalize(TBN*nm);
  }
  #endif
  vec3 V=normalize(cameraPosition-vWP);
  float wetBase=uWet*uWetable;
  vec3 base=tx.rgb*uColor;
  float up=smoothstep(0.55,0.9,n0.y);
  float pud=wetBase>0.?smoothstep(0.38,0.7,vnoise(vWP.xz*0.16)+(0.5-hgt)*0.4):0.;
  float wk=max(wetBase*(0.5+0.5*pud)*up,sandWet*0.7);
  n=normalize(mix(n,n0,clamp(pud*wetBase*up*1.3,0.,1.)));
  if(wk>0.05&&uRainAmt>0.){ vec2 rp=ripple(vWP.xz*1.7); n=normalize(n+vec3(rp.x,0.,rp.y)*0.5*uRainAmt*min(1.,wk*1.5)); }
  base*=1.-0.45*max(wetBase,sandWet*0.8);
  float gloss=uGloss+wk*1.3;
  float sh=shadowAt(vWP,n0);
  float keyK=mix(1.,mix(0.2,0.85,step(0.01,uShadowOn)),uInterior);
  float rough=mix(uRough,0.06,clamp(wk*1.4,0.,1.));
  { vec3 dx=dFdx(n),dy=dFdy(n); float a2=pow(rough,4.)+min(0.5*(dot(dx,dx)+dot(dy,dy)),0.18); rough=sqrt(sqrt(min(a2,1.))); }
  vec3 f0=mix(vec3(0.04*uSpec),base,uMetal);
  vec3 L,S=vSv,envS=vec3(0.);
  bool pbr=uPBR>0.5&&uPerPixel>0.5;
  if(uUnlit>0.5) L=vec3(1.);
  else{
    vec3 amb=uPerPixel>0.5?mix(uGround,uAmbient,n.y*0.5+0.5)*mix(1.,0.5,uInterior):vAmb;
    float kd=uPerPixel>0.5?ndl(n,uKeyDir,uTwoSided):vKey;
    L=amb+uKeyCol*(kd*keyK*sh)+vLv;
    if(pbr){
      L+=lightsPBR(vWP,n,V,uTwoSided,uInterior,rough,f0,S);
      if(uTwoSided<0.5) S+=uKeyCol*ggx(n,V,uKeyDir,rough,f0)*(sh*keyK);
      float NoV=max(dot(n,V),1e-3); vec2 ab=envBRDF(NoV,rough);
      vec3 R=reflect(-V,n); vec3 envC=mix(hazeCol(normalize(vec3(R.x,abs(R.y),R.z))),mix(uGround,uAmbient,0.6)*1.3,rough*rough);
      envC=mix(envC,amb*1.2,uInterior*0.8);
      float own=uSSROn*clamp(wk*1.5,0.,1.);
      envS=envC*(f0*ab.x+ab.y)*(1.+uEnv)*(1.-own)*(0.75+0.25*sh)*(uTwoSided>0.5?0.3:1.);
    } else {
      if(uPerPixel>0.5) L+=pointLights(vWP,n,V,uTwoSided,uInterior,gloss,uShin,S);
      if(gloss>0.){ vec3 hk=normalize(uKeyDir+V); S+=uKeyCol*(pow(max(dot(n,hk),0.),uShin*2.)*gloss*sh*keyK); }
    }
  }
  vec3 diffC=pbr?base*(1.-uMetal):base;
  vec3 col;
  #if defined(WINDOWS)
  float glass=step(tx.a,0.75);
  vec3 R0=reflect(-V,n); float fr0=0.12+0.88*pow(omc(dot(n,V)),3.);
  vec3 gcol=vec3(0.035,0.04,0.06)*(L*0.6+0.4)+hazeCol(normalize(vec3(R0.x,abs(R0.y),R0.z)))*fr0*0.55;
  col=mix(diffC*L+S+envS,gcol+S*0.5+tx.rgb*vEm*1.5,glass);
  #elif defined(TOWER)
  vec2 q=vUv/vTw.zw; vec2 ce=floor(q); vec2 f=fract(q);
  float glass=step(0.14,f.x)*step(f.x,0.86)*step(0.22,f.y)*step(f.y,0.92);
  float hh=hash12(ce+vTw.x*13.7); float lit;
  if(vTw.y<0.5) lit=step(hh,uLitFrac);
  else if(vTw.y<1.5) lit=step(fract(ce.y*0.618+vTw.x),uLitFrac*1.6)*step(hh,0.85);
  else lit=step(mod(ce.x+ce.y,3.),0.5)*step(hh,0.4+uLitFrac);
  vec3 tint=mix(vec3(1.,0.82,0.6),vec3(0.6,0.9,1.),step(0.6,hash12(ce*1.7+3.1)));
  if(hash12(ce+5.)>0.93) tint=vec3(1.,0.5,0.85);
  vec3 R1=reflect(-V,n); float fr1=0.15+0.85*pow(omc(dot(n,V)),3.);
  vec3 gl=vec3(0.03,0.045,0.07)*L+hazeCol(normalize(vec3(R1.x,abs(R1.y),R1.z)))*fr1*0.6+S;
  float blinds=0.75+0.25*step(0.5,fract(f.y*7.));
  gl+=tint*lit*(0.6+0.4*step(0.3,f.y))*1.4*blinds;
  col=mix(diffC*L+S+envS,gl,glass);
  #else
  col=diffC*L+S+envS;
  #endif
  if(!pbr){ float env=uEnv+wk;
    if(env>0.){ vec3 R=reflect(-V,n); float fr=0.08+0.92*pow(omc(dot(n,V)),4.); col+=hazeCol(normalize(vec3(R.x,abs(R.y),R.z)))*fr*env*0.55*mix(1.,0.25,uInterior); } }
  col+=tx.rgb*uEmissive;
  float fo=fogAmt(length(cameraPosition-vWP),vWP.y)*mix(1.,0.25,uInterior);
  col=mix(col,hazeCol(-V),fo);
  float refl=max(wk,uSSRk*uSSROn)*(1.-fo);
  if(any(isnan(col))||any(isinf(col))) col=vec3(0.);
  gl_FragColor=vec4(col,uOpacity<0.999?uOpacity*tx.a:(uInterior>0.5?-refl:refl));
}

uniform vec2 uRes; uniform float uSnap; uniform float uPerPixel;
uniform vec3 uFogColor; uniform vec3 uSkyMid; uniform vec3 uSkyTop; uniform float uFogDensity; uniform float uHaze; uniform float uHazeH;
uniform vec3 uSunDir; uniform vec3 uSunTop; uniform vec3 uSunBot; uniform float uSunGlow; uniform float uSunVis;
uniform vec3 uAmbient; uniform vec3 uGround; uniform vec3 uKeyDir; uniform vec3 uKeyCol;
uniform vec3 uLPos[NO]; uniform vec3 uLCol[NO]; uniform float uLRange[NO]; uniform vec4 uLDir[NO];
uniform vec3 uIPos[NI]; uniform vec3 uICol[NI]; uniform float uIRange[NI];
uniform float uT; uniform float uWind; uniform vec3 uWindK; uniform vec3 uWindDir; uniform float uLeak;
vec4 psxSnap(vec4 c){ if(uSnap>0.){ vec2 g=uRes*0.5/uSnap; c.xy=floor(c.xy/c.w*g+0.5)/g*c.w; } return c; }
vec3 hazeCol(vec3 d){
  vec3 c=mix(uFogColor,uSkyMid,smoothstep(0.03,0.4,d.y));
  float s=max(dot(d,uSunDir),0.);
  return c+mix(uSunBot,uSunTop,0.35)*uSunGlow*uSunVis*(pow(s,64.)*0.35+pow(s,6.)*0.2);
}
float fogAmt(float d,float wy){
  float f=uFogDensity*d; float a=1.-exp(-f*f);
  float hy=max((wy+cameraPosition.y)*0.5,0.);
  float h=1.-exp(-uHaze*0.012*d*exp(-hy/max(uHazeH,0.5)));
  return 1.-(1.-a)*(1.-h);
}
float omc(float x){ return clamp(1.-x,0.,1.); }
float ndl(vec3 n,vec3 l,float two){ float d=dot(n,l); return two>0.5?abs(d)*0.75+0.25:max(d*0.9+0.1,0.); }
float spot(vec4 sd,vec3 l){ if(sd.w<-0.5) return 1.; return smoothstep(sd.w,sd.w+0.2,dot(-l,sd.xyz)); }
vec3 pointLights(vec3 wp,vec3 n,vec3 V,float two,float interior,float gloss,float shin,inout vec3 S){
  vec3 L=vec3(0.); float ext=mix(1.,uLeak,interior);
  for(int i=0;i<NO;i++){
    vec3 d=uLPos[i]-wp; float dist=length(d); float at=clamp(1.-dist/uLRange[i],0.,1.); at*=at;
    if(at<=0.) continue;
    vec3 l=d/max(dist,1e-3); at*=spot(uLDir[i],l);
    if(at<=0.) continue;
    L+=uLCol[i]*(at*ndl(n,l,two)*ext);
    if(gloss>0.){ vec3 h=normalize(l+V); S+=uLCol[i]*(at*pow(max(dot(n,h),0.),shin)*gloss*ext); }
  }
  if(interior>0.5){
    for(int i=0;i<NI;i++){
      vec3 d=uIPos[i]-wp; float dist=length(d); float at=clamp(1.-dist/uIRange[i],0.,1.); at*=at;
      if(at<=0.) continue;
      vec3 l=d/max(dist,1e-3);
      L+=uICol[i]*(at*ndl(n,l,two));
      if(gloss>0.){ vec3 h=normalize(l+V); S+=uICol[i]*(at*pow(max(dot(n,h),0.),shin)*gloss); }
    }
  }
  return L;
}
float D_GGX(float NoH,float a){ float a2=a*a; float d=NoH*NoH*(a2-1.)+1.; return a2/(3.14159265*d*d); }
float V_SJ(float NoV,float NoL,float a){ float a2=a*a; return 0.5/max(NoL*sqrt(NoV*NoV*(1.-a2)+a2)+NoV*sqrt(NoL*NoL*(1.-a2)+a2),1e-5); }
vec3 ggx(vec3 n,vec3 v,vec3 l,float r,vec3 f0){
  float NoL=max(dot(n,l),0.); if(NoL<=0.) return vec3(0.);
  vec3 h=normalize(l+v); float NoV=max(dot(n,v),1e-3), NoH=max(dot(n,h),0.), VoH=max(dot(v,h),0.), a=max(r*r,0.0064);
  return (f0+(1.-f0)*pow(omc(VoH),5.))*min(D_GGX(NoH,a)*V_SJ(NoV,NoL,a)*NoL,24.);
}
vec2 envBRDF(float NoV,float r){ vec4 rr=r*vec4(-1.,-0.0275,-0.572,0.022)+vec4(1.,0.0425,1.04,-0.04); float a=min(rr.x*rr.x,exp2(-9.28*NoV))*rr.x+rr.y; return vec2(-1.04,1.04)*a+rr.zw; }
vec3 lightsPBR(vec3 wp,vec3 n,vec3 V,float two,float interior,float rough,vec3 f0,inout vec3 S){
  vec3 L=vec3(0.); float ext=mix(1.,uLeak,interior);
  for(int i=0;i<NO;i++){
    vec3 d=uLPos[i]-wp; float dist=length(d); float at=clamp(1.-dist/uLRange[i],0.,1.); at*=at;
    if(at<=0.) continue;
    vec3 l=d/max(dist,1e-3); at*=spot(uLDir[i],l);
    if(at<=0.) continue;
    L+=uLCol[i]*(at*ndl(n,l,two)*ext);
    if(two<0.5) S+=uLCol[i]*ggx(n,V,l,rough,f0)*(at*ext);
  }
  if(interior>0.5){
    for(int i=0;i<NI;i++){
      vec3 d=uIPos[i]-wp; float dist=length(d); float at=clamp(1.-dist/uIRange[i],0.,1.); at*=at;
      if(at<=0.) continue;
      vec3 l=d/max(dist,1e-3);
      L+=uICol[i]*(at*ndl(n,l,two));
      if(two<0.5) S+=uICol[i]*ggx(n,V,l,rough,f0)*at;
    }
  }
  return L;
}
vec3 omniLights(vec3 wp){ vec3 L=vec3(0.); for(int i=0;i<NO;i++){ float d=length(uLPos[i]-wp); float a=clamp(1.-d/uLRange[i],0.,1.); L+=uLCol[i]*a*a; } return L; }
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y); }

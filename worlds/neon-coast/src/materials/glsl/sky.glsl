uniform float uSunSize; uniform float uSunStripes; uniform vec3 uMoonDir; uniform float uMoon; uniform float uStars; uniform float uMount; uniform float uSkyline;
vec3 skyCol(vec3 d){
  float h=d.y;
  vec3 c=mix(uFogColor,uSkyMid,smoothstep(0.0,0.2,h));
  c=mix(c,uSkyTop,smoothstep(0.16,0.7,h));
  float az=atan(d.z,d.x); float el=asin(clamp(h,-1.,1.));
  if(uStars>0.&&h>0.02){
    vec2 g=vec2(az,el)*240.; vec2 ci=floor(g); float hs=hash12(ci);
    if(hs>0.988){ vec2 f=fract(g)-0.5; float tw=0.65+0.35*sin(6.2831853*(uT*(1.+floor(hash12(ci+7.)*3.))+hs*9.));
      c+=vec3(0.9,0.85,1.)*(1.-smoothstep(0.12,0.38,length(f)))*uStars*tw*smoothstep(0.02,0.25,h)*(hs-0.988)*90.; }
  }
  if(uMoon>0.){
    float md=acos(clamp(dot(d,uMoonDir),-1.,1.)); float mr=0.032;
    c+=vec3(0.75,0.7,1.)*uMoon*(exp(-md*12.)*0.3+exp(-md*40.)*0.25);
    if(md<mr){ float cr=vnoise(vec2(az,el)*260.)*0.22+vnoise(vec2(az,el)*90.)*0.12; c=mix(c,vec3(1.,0.95,1.)*(1.15-cr),(1.-smoothstep(mr*0.9,mr,md))*uMoon); }
  }
  float s=max(dot(d,uSunDir),0.);
  c+=mix(uSunBot,uSunTop,0.35)*uSunGlow*uSunVis*(pow(s,64.)*0.35+pow(s,6.)*0.2);
  vec3 rt=normalize(cross(uSunDir,vec3(0.,1.,0.))); vec3 up=normalize(cross(rt,uSunDir));
  float su=dot(d,rt)/uSunSize, sv=dot(d,up)/uSunSize; float sr=length(vec2(su,sv));
  if(dot(d,uSunDir)>0.&&sr<1.){
    vec3 sc=mix(uSunBot,uSunTop,smoothstep(-0.85,0.75,sv));
    float cut=0.;
    if(sv<0.4&&uSunStripes>0.5){ float k=(0.4-sv)/1.4; float band=fract(k*uSunStripes); float gap=mix(0.12,0.6,k); float aa=0.035*uSunStripes; cut=1.-smoothstep(gap-aa,gap+aa,band); }
    c=mix(c,sc*1.12,(1.-smoothstep(0.985,1.,sr))*(1.-cut)*uSunVis);
  }
  float west=smoothstep(1.3,2.1,abs(az));
  float m=uMount*west*max(0.,0.013+0.009*sin(az*3.+1.3)+0.006*sin(az*7.+0.4)+0.004*sin(az*13.+2.1)+0.0025*sin(az*29.+0.7));
  float dw=3.14159-abs(az); float sk=0.;
  if(uSkyline>0.&&dw<0.5){ float col=floor(az*330.); float bh=hash12(vec2(col,3.1)); sk=(0.004+bh*bh*0.024*(0.5+0.5*sin(az*9.+1.)))*(1.-smoothstep(0.3,0.5,dw))*uSkyline; }
  float top=max(m,sk);
  if(h<top&&h>-0.05){
    vec3 mc=mix(uFogColor,uSkyTop,0.45)*0.72;
    vec3 sc2=sk>m?mix(uFogColor,uSkyTop,0.7)*0.45:mc;
    if(sk>m){ vec2 wg=vec2(az*2000.,h*2000.); if(hash12(floor(wg))>0.92&&fract(wg.y)<0.5) sc2+=vec3(1.,0.8,0.6)*0.6*uSkyline; }
    c=mix(c,sc2,0.85);
  }
  return c;
}

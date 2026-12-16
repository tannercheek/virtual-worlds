uniform float uInterior; uniform float uTwoSided; uniform float uUnlit; uniform float uWetable; uniform float uGloss; uniform float uShin; uniform float uWet;
uniform vec2 uTile; uniform vec2 uOff;
#ifdef WINDOWS
attribute vec4 aWin; uniform float uLitFrac; varying vec3 vEm;
#endif
#ifdef TOWER
attribute vec4 aTw; varying vec4 vTw;
#endif
#ifdef TERRAIN
attribute vec3 aW; varying vec3 vW;
#endif
#ifdef SWAY
attribute vec4 aSway;
#endif
#ifdef CURTAIN
attribute vec2 aCur;
#endif
varying vec2 vUv; varying vec3 vAff; varying vec3 vWP; varying vec3 vN; varying vec3 vLv; varying vec3 vSv; varying vec3 vAmb; varying float vKey;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  float a=6.2831853*uT;
  #ifdef SWAY
  float s=sin(a*uWindK.x+aSway.y)*0.65+sin(a*uWindK.y+aSway.y*1.7)*0.35;
  vec3 off=uWindDir*(uWind*(0.45+0.55*s)*aSway.x);
  float fl=sin(a*uWindK.z+aSway.w)*0.6+sin(a*(uWindK.z+2.)+aSway.w*2.3)*0.4;
  off+=(vec3(0.,0.6,0.)+uWindDir*0.4)*(fl*uWind*aSway.z*0.5);
  wp.xyz+=off;
  #endif
  #ifdef CURTAIN
  float cs=sin(a*uWindK.x+position.z*1.9+aCur.y)*0.6+sin(a*uWindK.z+position.z*3.3+aCur.y*2.1)*0.4;
  float hang=aCur.x*aCur.x;
  wp.x-=(0.08+0.45*uWind*(0.55+0.45*cs))*hang;
  wp.z+=0.12*uWind*cs*hang;
  #endif
  vec3 n=normalize(mat3(modelMatrix)*normal);
  vec3 V=normalize(cameraPosition-wp.xyz);
  vec3 L=vec3(0.),S=vec3(0.),A=vec3(1.); float kd=0.;
  if(uUnlit<0.5){
    A=mix(uGround,uAmbient,n.y*0.5+0.5)*mix(1.,0.5,uInterior);
    kd=ndl(n,uKeyDir,uTwoSided);
    if(uPerPixel<0.5){ float g=uGloss+uWet*uWetable*smoothstep(0.55,0.9,n.y)*1.1; L+=pointLights(wp.xyz,n,V,uTwoSided,uInterior,g,uShin,S); }
  }
  vLv=L; vSv=S; vAmb=A; vKey=kd; vWP=wp.xyz; vN=n;
  vec4 cp=psxSnap(projectionMatrix*(viewMatrix*wp));
  vUv=uv/uTile+uOff; vAff=vec3(vUv*cp.w,cp.w);
  #ifdef WINDOWS
  vEm=aWin.rgb*step(aWin.w,uLitFrac);
  #endif
  #ifdef TOWER
  vTw=aTw;
  #endif
  #ifdef TERRAIN
  vW=aW;
  #endif
  gl_Position=cp;
}

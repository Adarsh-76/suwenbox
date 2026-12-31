/** Original synthetic ridge paths. No sensor, image upload, or biometric input. */
export function fingerprintRidges() {
  const paths: number[][][]=[]
  for(let ridge=0;ridge<39;ridge++) {
    const r=.12+ridge*.046
    let path:number[][]=[]
    for(let j=0;j<=220;j++) {
      const t=-2.8+j/220*5.65
      const x=r*Math.sin(t)+.16*Math.sin(t*2)+.1
      const y=.35+r*1.3*Math.cos(t)-.18*x+.06*Math.sin(x*4+t)
      const wx=x+.09*Math.sin(y*2.5)+.018*Math.sin(j*.15+ridge)
      const inside=wx*wx/3.1+(y+.15)**2/5.1<1
      const ending=(ridge%7===2 && j>135 && j<146)||(ridge%11===4&&j>48&&j<59)
      if(!inside||ending){if(path.length>2)paths.push(path);path=[];continue}
      path.push([wx,y,.2*Math.sqrt(Math.max(0,1-wx*wx/4-y*y/7))+.006*Math.sin(j*.3)])
      if(ridge%8===3&&j===100){const branch:number[][]=[];for(let k=0;k<40;k++)branch.push([wx+k*.009,y-k*.017,.15]);paths.push(branch)}
    }
    if(path.length>2)paths.push(path)
  }
  // Lower delta: flowing ridges reconnect the loop to the fingertip outline.
  for(let row=0;row<18;row++){const path:number[][]=[];for(let j=0;j<140;j++){const x=-1.6+j/139*3.2,y=-.65-row*.075-.28*Math.exp(-(((x-.3)*2)**2))+.12*x;if(x*x/3.1+(y+.15)**2/5.1<1)path.push([x,y,.12])}if(path.length>2)paths.push(path)}
  return paths
}

// OSM geometry stays in the same Web Mercator coordinates as Leaflet's tiles.
// Use the regional extract outside the detailed candidate neighborhoods.
const streetPaths=new Map();
const streetLayer=L.gridLayer({tileSize:256,minZoom:9,maxZoom:20,noWrap:true,
  zIndex:3,keepBuffer:1,updateWhenZooming:false});
streetLayer.createTile=function({x,y,z}){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const streetsOnly=basemapSelect.value==='streets';
  if(streetsOnly){
    ctx.fillStyle='#f3f2e9';
    ctx.fillRect(0,0,512,512);
  }
  const factor=2**(14-z);
  const firstX=Math.floor(x*factor),firstY=Math.floor(y*factor);
  const detail=z>=14&&STREETS['14-'+firstX+'-'+firstY];
  const source=detail?14:11;
  const ratio=2**(source-z);
  const unit=512/(4096*ratio);
  for(let i=Math.floor(x*ratio);i<(x+1)*ratio;i++){
    for(let j=Math.floor(y*ratio);j<(y+1)*ratio;j++){
      const key=source+'-'+i+'-'+j;
      if(!STREETS[key])continue;
      if(!streetPaths.has(key)){
        const paths={};
        for(const [type,path] of Object.entries(STREETS[key]))paths[type]=new Path2D(path);
        streetPaths.set(key,paths);
      }
      const shapes=streetPaths.get(key);
      ctx.save();
      ctx.setTransform(unit,0,0,unit,(i-x*ratio)*4096*unit,(j-y*ratio)*4096*unit);
      ctx.beginPath();ctx.rect(0,0,4096,4096);ctx.clip();
      ctx.lineJoin=ctx.lineCap='round';
      const fill=(type,color)=>{
        if(shapes[type]){ctx.fillStyle=color;ctx.fill(shapes[type]);}
      };
      const line=(type,color,width)=>{
        if(!shapes[type])return;
        ctx.strokeStyle=color;ctx.lineWidth=width*2/unit;ctx.stroke(shapes[type]);
      };
      if(streetsOnly){
        fill('green','#cddfc6');fill('urban','#e6e3dc');
        fill('water','#99cfe4');line('waterway','#81c4de',Math.max(1,2**(z-15)));
      }else if(z>=13){
        line('waterway','#7bdbffbb',1.6);line('water','#7bdbffbb',1.4);
      }
      if(!streetsOnly)ctx.globalAlpha=z<12?.27:z<14?.5:.8;
      const road=Math.max(1,Math.min(14,2**(z-14)));
      const main=!streetsOnly&&z<12?1.25:Math.max(2,road*1.6);
      line('transportation',streetsOnly?'#cdd1cb':'#17362c90',road+1.8);
      line('main',streetsOnly?'#cba863':'#473219aa',main+2);
      line('transportation',streetsOnly?'#fff':'#ffffffbd',road);
      line('main','#ffdc87',main);
      if(z>=15){
        if(streetsOnly)fill('building','#c6bdb3');
        line('building',streetsOnly?'#a29a90':'#ffffffaf',1);
      }
      ctx.restore();
    }
  }
  return canvas;
};

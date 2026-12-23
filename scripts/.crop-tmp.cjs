const sharp=require("sharp");
(async()=>{const [src,out,top,h,left,w]=process.argv.slice(2);const m=await sharp(src).metadata();await sharp(src).extract({left:+(left||0),top:+top,width:+(w||m.width),height:Math.min(+h,m.height-top)}).toFile(out);})();

// Leave room for multipart framing and listing metadata under the host limit.
const budget = 4_000_000;
export async function fitUploads(files: File[]): Promise<Blob[]> {
  if (files.reduce((sum,f)=>sum+f.size,0)<=budget) return files;
  const result: Blob[] = [];
  const share = Math.floor(budget/files.length);
  for (const file of files) {
    if (file.size <= share) { result.push(file); continue; }
    if (file.size>5242880 || !["image/jpeg","image/png","image/webp"].includes(file.type))
      throw Error("Choose JPEG, PNG or WebP files up to 5 MB.");
    const image = await createImageBitmap(file).catch(()=>null);
    if(!image) throw Error("Unable to read the image. Choose a different photo.");
    try {
      if(image.width*image.height>16777216) throw Error("Choose an image up to 16 megapixels.");
      const canvas=document.createElement("canvas");
      let scale=Math.min(1,1800/Math.max(image.width,image.height));
      for (;;) {
        canvas.width=Math.max(1,Math.round(image.width*scale));
        canvas.height=Math.max(1,Math.round(image.height*scale));
        const context=canvas.getContext("2d");
        if(!context) throw Error("Image processing unavailable. Choose smaller files.");
        context.drawImage(image,0,0,canvas.width,canvas.height);
        const encoded=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",0.86));
        if(encoded && encoded.size<=share){result.push(encoded);break;}
        if(!encoded || Math.max(canvas.width,canvas.height)<=480)
          throw Error("Choose smaller images to fit the upload limit.");
        scale*=0.75;
      }
    } finally { image.close(); }
  }
  return result;
}

import type {GeoJSONSource,Map as GLMap} from "maplibre-gl"
import type {Pin} from "./query"
export function points(items:Pin[]){
 return {type:"FeatureCollection" as const,features:items.map(p=>({type:"Feature" as const,geometry:{type:"Point" as const,coordinates:[p.longitude,p.latitude]},properties:{slug:p.slug,label:(p.is_demo?"DEMO · ":"")+p.quantity+" "+p.unit}}))}
}
export function installLayers(map:GLMap,choose:(slug:string)=>void,overlap:()=>void){
 map.addSource("materials",{type:"geojson",data:points([]),cluster:true,clusterRadius:46,clusterMaxZoom:14})
 map.addSource("chosen",{type:"geojson",data:points([])})
 map.addLayer({id:"clusters",source:"materials",type:"circle",filter:["has","point_count"],paint:{"circle-color":"#10563f","circle-radius":["step",["get","point_count"],19,10,23,50,27],"circle-stroke-width":2,"circle-stroke-color":"white"}})
 map.addLayer({id:"pins",source:"materials",type:"circle",filter:["!",["has","point_count"]],paint:{"circle-color":"white","circle-radius":8,"circle-stroke-width":3,"circle-stroke-color":"#14694f"}})
 map.addLayer({id:"selection",source:"chosen",type:"circle",paint:{"circle-radius":13,"circle-stroke-width":4,"circle-stroke-color":"white","circle-color":"#167456"}})
 if(map.getStyle()?.glyphs){
 map.addLayer({id:"counts",source:"materials",type:"symbol",filter:["has","point_count"],layout:{"text-field":["to-string",["get","point_count"]],"text-font":["Noto Sans Regular"],"text-size":14,"text-allow-overlap":true},paint:{"text-color":"white"}})
 for(const source of ["materials","chosen"])map.addLayer({id:source+"-labels",source,type:"symbol",filter:["!",["has","point_count"]],layout:{"text-field":["get","label"],"text-font":["Noto Sans Regular"],"text-size":13,"text-offset":[0,-1.8],"text-allow-overlap":source==="chosen"},paint:{"text-color":"#10563f","text-halo-color":"white","text-halo-width":2}})
 }
 map.on("click",async e=>{
 const hits=map.queryRenderedFeatures(e.point,{layers:["clusters","pins","selection"]})
 const first=hits[0]
 if(!first||first.geometry.type!=="Point")return
 if(first.properties.cluster){
 const source=map.getSource<GeoJSONSource>("materials")
 try{
 const zoom=await source?.getClusterExpansionZoom(first.properties.cluster_id)
 if(zoom!==undefined&&map.getSource("materials")===source)map.easeTo({center:[first.geometry.coordinates[0],first.geometry.coordinates[1]],zoom:Math.max(map.getZoom()+1,zoom)})
 }catch{/* A newer viewport replaced this cluster. */}
 }else if(hits.length>1)overlap()
 else choose(first.properties.slug)
 })
 for(const id of ["clusters","pins","selection"]){
 map.on("mouseenter",id,()=>{map.getCanvas().style.cursor="pointer"})
 map.on("mouseleave",id,()=>{map.getCanvas().style.cursor=""})
 }
}
export function show(map:GLMap,items:Pin[],selected?:Pin){
 map.getSource<GeoJSONSource>("materials")?.setData(points(items.filter(i=>i.slug!==selected?.slug)))
 map.getSource<GeoJSONSource>("chosen")?.setData(points(selected?[selected]:[]))
}

import type { MapOptions } from "maplibre-gl"
const style=process.env.NEXT_PUBLIC_MAP_STYLE_URL||"https://tiles.openfreemap.org/styles/positron"
const origin=new URL(style)
if(origin.protocol!=="https:"||origin.username||origin.password)throw Error("Invalid public map style")
export const mapOrigins=[origin.origin,...(process.env.NEXT_PUBLIC_MAP_TILE_ORIGINS||"").split(/\s+/).filter(Boolean).map(value=>{
 const url=new URL(value)
 if(url.protocol!=="https:")throw Error("Invalid public tile origin")
 return url.origin
})].join(" ")
export const mapOptions:Pick<MapOptions,"style"|"transformStyle"|"attributionControl">={
 style,attributionControl:{compact:true,customAttribution:process.env.NEXT_PUBLIC_MAP_ATTRIBUTION?.replace(/[<>]/g,"")},
 transformStyle:(_,next)=>({...next,layers:next.layers.filter(l=>!["highway-shield-non-us","highway-shield-us-interstate","road_shield_us"].includes(l.id))})
}

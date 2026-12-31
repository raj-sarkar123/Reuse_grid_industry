import type { GeoJSONSource, Map as GLMap } from "maplibre-gl";
import type { Pin } from "./query";
export function points(items: Pin[]) {
  return {
    type: "FeatureCollection" as const,
    features: items.map((p) => ({
      type: "Feature" as const,
      geometry: {
        type: "Point" as const,
        coordinates: [p.longitude, p.latitude],
      },
      properties: {
        slug: p.slug,
        label: (p.is_demo ? "DEMO · " : "") + p.quantity + " " + p.unit,
      },
    })),
  };
}
// The tip is at (24,60). The inner subpath is a true cutout.
async function artwork(color:string,selected=false,cluster=false){
 const img=new Image();
 const body="M24 60C20 52 3 37 3 23a21 21 0 1 1 42 0c0 14-17 29-21 37Z";
 const hole="M34 23a10 10 0 1 0-20 0a10 10 0 1 0 20 0Z";
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="180" viewBox="0 0 48 60">
 <path d="${body}" stroke="${selected?"#99f2bf":"#fff"}" stroke-width="${selected?6:3}" fill="none" stroke-linejoin="round"/>
 <path fill="${color}" fill-rule="evenodd" d="${body}${cluster?"":hole}"/>
 ${cluster?'<circle cx="24" cy="23" r="16" fill="#edfff4"/>':""}</svg>`;
 img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
 await img.decode();
 return img;
}
export async function installLayers(
  map: GLMap,
  choose: (slug: string) => void,
  overlap: () => void,
  cancelled:()=>boolean,
) {
  const [pin,active,group]=await Promise.all([artwork("#104B38"),artwork("#00985b",true),artwork("#11644a",false,true)]);
 if(cancelled())return;
 map.addImage("rg-pin",pin,{pixelRatio:3});
 map.addImage("rg-active",active,{pixelRatio:3});
 map.addImage("rg-cluster",group,{pixelRatio:3});
  map.addSource("materials", {
    type: "geojson",
    data: points([]),
    cluster: true,
    clusterRadius: 46,
    clusterMaxZoom: 14,
  });
  map.addSource("chosen", { type: "geojson", data: points([]) });
  for(const id of ["clusters","pins","selection"] as const){
 const cluster=id==="clusters", selected=id==="selection";
 map.addLayer({id,source:selected?"chosen":"materials",type:"symbol",
 filter:cluster?["has","point_count"]:["!",["has","point_count"]],
 layout:{
 "icon-image":cluster?"rg-cluster":selected?"rg-active":"rg-pin",
 "icon-size":cluster?1:["interpolate",["linear"],["zoom"],2,selected?.68:.50,15,selected?.86:.66],
 "icon-anchor":"bottom","icon-allow-overlap":true,"icon-ignore-placement":true,"icon-pitch-alignment":"viewport"
 }});
 }
 if(map.getStyle()?.glyphs){
 map.addLayer({id:"counts",source:"materials",type:"symbol",filter:["has","point_count"],layout:{
 "text-field":["to-string",["get","point_count"]],"text-font":["Noto Sans Regular"],"text-size":13,"text-offset":[0,-2.84],"text-allow-overlap":true,"text-ignore-placement":true
 },paint:{"text-color":"#103e30"}});

    for (const source of ["materials", "chosen"])
      map.addLayer({
        id: source + "-labels",
        source,
        type: "symbol",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 13,
          "text-offset": [0, source==="chosen"?-4.6:-3.8],
          "text-allow-overlap": source === "chosen",
        },
        paint: {
          "text-color": "#10563f",
          "text-halo-color": "white",
          "text-halo-width": 2,
        },
      });
  }
  map.on("click", async (e) => {
    const hits = map.queryRenderedFeatures(e.point, {
      layers: ["clusters", "pins", "selection"],
    });
    const first = hits[0];
    if (!first || first.geometry.type !== "Point") return;
    if (first.properties.cluster) {
      const source = map.getSource<GeoJSONSource>("materials");
      try {
        const zoom = await source?.getClusterExpansionZoom(
          first.properties.cluster_id,
        );
        if (zoom !== undefined && map.getSource("materials") === source)
          map.easeTo({
            center: [
              first.geometry.coordinates[0],
              first.geometry.coordinates[1],
            ],
            zoom: Math.max(map.getZoom() + 1, zoom),
          });
      } catch {
        /* A newer viewport replaced this cluster. */
      }
    } else if (hits.length > 1) overlap();
    else choose(first.properties.slug);
  });
  for (const id of ["clusters", "pins", "selection"]) {
    map.on("mouseenter", id, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", id, () => {
      map.getCanvas().style.cursor = "";
    });
  }
}
export function show(map: GLMap, items: Pin[], selected?: Pin) {
  map
    .getSource<GeoJSONSource>("materials")
    ?.setData(points(items.filter((i) => i.slug !== selected?.slug)));
  map
    .getSource<GeoJSONSource>("chosen")
    ?.setData(points(selected ? [selected] : []));
}

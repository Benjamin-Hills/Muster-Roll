import * as m from "@alpaca-software/40kdc-data";
import fs from "node:fs";
const ds=m.dataset;
const items=(c)=>c?.ix?.items??c?.all?.map(x=>x.raw??x)??(Array.isArray(c)?c:[]);
const missions=items(ds.missions),cards=items(ds.missionCards),matchups=items(ds.missionMatchups),deployments=items(ds.deploymentPatterns),layouts=items(ds.terrainLayouts);
const allTemplates=items(ds.terrainTemplates);
const templateById=new Map(allTemplates.map(t=>[t.id,t]));
const used=new Set();
function collectTemplate(id){if(!id||used.has(id))return;const t=templateById.get(id);if(!t)throw new Error("Missing terrain template "+id);used.add(id);for(const f of t.features??[])collectTemplate(f.template)}
for(const layout of layouts)for(const piece of layout.pieces??[])collectTemplate(piece.template);
const templates=allTemplates.filter(t=>used.has(t.id));
const resolvedLayouts=layouts.map(layout=>({
 ...layout,
 map_geometry:m.resolveLayout(layout,templates),
 measurements:m.keystoneMeasurements(layout,templates,layout.board??m.BOARD_INCHES)
}));
const pairKey=(a,b)=>[a,b].sort().join("|");
const matched=resolvedLayouts.filter(x=>x.mission_matchup_id);
const pairGroups=new Map();
for(const layout of matched){const matchup=matchups.find(x=>x.id===layout.mission_matchup_id);if(!matchup)throw new Error("Layout "+layout.id+" references missing matchup "+layout.mission_matchup_id);const k=pairKey(matchup.disposition,matchup.opponent_disposition);pairGroups.set(k,[...(pairGroups.get(k)??[]),layout])}
const expectedPairs=new Set(matchups.map(x=>pairKey(x.disposition,x.opponent_disposition)));
if(pairGroups.size!==expectedPairs.size)throw new Error("Battlefield coverage mismatch: "+pairGroups.size+" of "+expectedPairs.size+" disposition pairs have layouts");
for(const [pair,group] of pairGroups){if(group.length!==3)throw new Error("Battlefield coverage mismatch for "+pair+": expected 3 layouts, found "+group.length);for(const layout of group){const expectedGeometry=(layout.pieces??[]).reduce((n,p)=>n+1+(!p.parent_area_id&&p.template?(templateById.get(p.template)?.features?.length??0):0),0);if(!layout.pieces?.length||layout.map_geometry.length!==expectedGeometry)throw new Error("Incomplete resolved geometry for "+layout.id+": expected "+expectedGeometry+", got "+layout.map_geometry.length);const expectedMeasurements=(layout.pieces??[]).reduce((n,p)=>n+(p.keystones??[]).length,0);if(layout.measurements.length!==expectedMeasurements)throw new Error("Incomplete keystone measurements for "+layout.id);const board=layout.board??m.BOARD_INCHES;for(const piece of layout.map_geometry)for(const point of piece.vertices??[]){if(!Number.isFinite(point.x)||!Number.isFinite(point.y))throw new Error("Invalid geometry coordinate in "+layout.id);if(point.x<-.01||point.y<-.01||point.x>board.width+.01||point.y>board.height+.01)throw new Error("Terrain geometry falls outside the board in "+layout.id)}for(const measurement of layout.measurements)if(!Number.isFinite(measurement.distance)||measurement.distance<0)throw new Error("Invalid measurement in "+layout.id)}}
const dispositions=items(ds.forceDispositions);
for(const [name,value] of Object.entries({missions,cards,matchups,deployments,layouts,templates})) if(!Array.isArray(value)) throw new Error('40kdc dataset is missing '+name);
if(!missions.length||!cards.length||!matchups.length||!deployments.length||!layouts.length||!dispositions.length) throw new Error('Mission dataset export is incomplete');
const out={meta:{source:'40kdc-data',edition:'11th',pkg:'@alpaca-software/40kdc-data@'+JSON.parse(fs.readFileSync('node_modules/@alpaca-software/40kdc-data/package.json')).version,counts:{missions:missions.length,cards:cards.length,matchups:matchups.length,deployments:deployments.length,layouts:resolvedLayouts.length,templates:templates.length,dispositions:dispositions.length}},dispositions,missions,cards,matchups,deployments,layouts:resolvedLayouts,templates};
fs.writeFileSync('missions.json',JSON.stringify(out));
console.log('missions',out.meta.counts,'battlefield coverage',pairGroups.size+' pairs / '+matched.length+' layouts');

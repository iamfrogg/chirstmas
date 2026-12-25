// Adapt tessellation while building assets; preserve curved silhouettes and materials.
window.configureGeometryQuality = function (T, quality) {
 const low=quality==='low',originals=new Map();
 const specs={SphereGeometry:[[1,low?12:24],[2,low?8:16]],CylinderGeometry:[[3,low?10:20]],ConeGeometry:[[2,low?10:20]],TorusGeometry:[[2,low?6:10],[3,low?18:36]]};
 for(const [name,limits]of Object.entries(specs)){const Base=T[name];originals.set(name,Base);T[name]=class extends Base{constructor(...args){for(const[index,max]of limits){if(args[index]!==undefined)args[index]=Math.min(args[index],max);}super(...args);}};}
 return ()=>{for(const[name,Base]of originals)T[name]=Base;};
};

// Spatial anchors only. The Game owns every model/asset choice.
export const MAX_ASSETS = 256;
export const MAX_NODE_ASSETS = 64;
export const validAssetPoints = points => Array.isArray(points) && points.length <= MAX_NODE_ASSETS &&
  points.every(p=>p && typeof p==="object" && !Array.isArray(p) &&
    Object.keys(p).every(k=>["x","y","yaw","scale","asset"].includes(k)) &&
    (!Object.hasOwn(p,"asset") || typeof p.asset==="string" && /^[a-z][a-z0-9-]{0,79}$/.test(p.asset)) &&
    [p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1) &&
    Number.isFinite(p.yaw)&&p.yaw>=-180&&p.yaw<=180 && Number.isFinite(p.scale)&&p.scale>=.25&&p.scale<=4);

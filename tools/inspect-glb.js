// быстрый разбор GLB: показываем, где основной вес
const fs = require("fs");
const f = "models/car.glb";
const buf = fs.readFileSync(f);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));
const buffers = (json.buffers || []).map((b, i) => ({
  i, byteLength: b.byteLength, uriPrefix: (b.uri || "").slice(0, 60), uriLen: (b.uri || "").length
}));
const images = (json.images || []).map((im, i) => ({
  i, mime: im.mimeType, uriPrefix: (im.uri || "").slice(0, 50), uriLen: (im.uri || "").length
}));
console.log(JSON.stringify({
  fileMB: +(buf.length / 1048576).toFixed(2),
  jsonChunkMB: +(jsonLen / 1048576).toFixed(2),
  binChunkBytes: buf.length - 20 - jsonLen - 8,
  meshes: (json.meshes || []).length,
  accessors: (json.accessors || []).length,
  buffers,
  images: images.slice(0, 8)
}, null, 2));

// Automatic graph lettering follows the vertex geometry, not the camera.
// Use the same document-space metrics for Studio, exports, and tutorial figures.
const REFERENCE_VERTEX=36;
const MIN_AUTO_FONT=12;
const MAX_AUTO_FONT=96;
function vertexScale(node) {
  if(!node||node.form==='frame')return 1;
  const width=node.size??REFERENCE_VERTEX;
  const height=node.form==='rect'?(node.height??width):width;
  return Math.sqrt(width*height)/REFERENCE_VERTEX;
}
function externalSize(override,base,scale) {
  if(override!==undefined)return override;
  // Keep an outside label readable even on a deliberately very small vertex.
  return Math.min(MAX_AUTO_FONT,Math.max(MIN_AUTO_FONT,base*.85,base*scale));
}
export function edgeWeightMetrics(style,from,to,base=15,gap=8) {
  const size=externalSize(style.labelSize,base,Math.sqrt(vertexScale(from)*vertexScale(to)));
  // As an automatic weight grows, lift its baseline to keep the edge visible.
  const dy=style.labelDy??(-gap-(style.labelSize===undefined?Math.max(0,size-base)*.55:0));
  return {size,dy};
}
export function vertexNoteMetrics(node,base=14) {
  const size=externalSize(node.annotationSize,base,vertexScale(node));
  const width=node.size??REFERENCE_VERTEX;
  const radius=(node.form==='rect'?(node.height??width):width)/2;
  const dy=node.annotationDy??(node.annotationSize===undefined?-Math.min(100,Math.max(35,radius+size*.55+4)):-35);
  return {size,dy};
}

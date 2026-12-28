// @ts-check
import { getNativeDefinition } from '../nodes/registry.js';
// Required ports and connected optional ports come from the public declaration.
export function nativeInputPorts(node, edges) {
  const connected = new Set(edges.map(edge => edge.to.input));
  return (getNativeDefinition(node.type)?.inputs ?? [])
    .filter(port => !port.optional || connected.has(port.id))
    .map(port => port.id);
}

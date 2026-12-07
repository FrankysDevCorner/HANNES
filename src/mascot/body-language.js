/** Read only explicit port diagnostics; never guess a port from a generic error. */
export function diagnosticPort(message = '') {
  const input = /^missing required connection: .+\.([^.]*)$/.exec(message);
  if (input) return { side: 'input', portId: input[1] };
  const output = /^(?:unknown output port: |operation \S+ did not return output )(.+)$/.exec(message);
  return output ? { side: 'output', portId: output[1] } : { side: null, portId: null };
}
export function approachNode(node, stage, character, side) {
  const left = node.left - character.width - 8;
  const right = node.right + 8;
  const preferred = side === 'input' ? left : right;
  const alternate = side === 'input' ? right : left;
  const fits = x => x >= stage.left && x + character.width <= stage.right;
  const x = fits(preferred) ? preferred : fits(alternate) ? alternate : Math.max(stage.left, Math.min(preferred, stage.right - character.width));
  const y = Math.max(stage.top, Math.min(node.top, stage.bottom - character.height));
  return { x, y };
}
export function facingTarget(character, target) {
  return target.left + target.width / 2 < character.left + character.width / 2 ? 'left' : 'right';
}

/** Keep the current orientation inside a central dead zone; gaze is SVG-local. */
export function pointerFacing(character, pointerX, current = 'right') {
  const dx = pointerX - (character.left + character.width / 2);
  const deadZone = Math.max(12, character.width * .18);
  return dx < -deadZone ? 'left' : dx > deadZone ? 'right' : current;
}
export function localGazeX(x, facing) {
  return facing === 'left' ? -x : x;
}

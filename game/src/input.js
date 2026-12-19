// Keyboard and mouse-drag steering. Arrows or WASD fly; Shift/Ctrl work the throttle.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    roll: 0, pitch: 0, throttleUp: false, throttleDown: false, brake: false,
    pressed: new Set(),
  };
  let dragX = 0, dragY = 0, dragging = false;

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    keys.add(e.key.toLowerCase());
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; dragX = e.clientX; dragY = e.clientY;
  });
  addEventListener('pointermove', (e) => {
    if (!dragging) return;
    input.mouseRoll = Math.max(-1, Math.min(1, (e.clientX - dragX) / 140));
    input.mousePitch = Math.max(-1, Math.min(1, (dragY - e.clientY) / 140));
  });
  addEventListener('pointerup', () => {
    dragging = false; input.mouseRoll = 0; input.mousePitch = 0;
  });

  input.poll = () => {
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    const up = keys.has('arrowup') || keys.has('w');
    const down = keys.has('arrowdown') || keys.has('s');
    input.roll = (right ? 1 : 0) - (left ? 1 : 0) + (input.mouseRoll || 0);
    input.roll = Math.max(-1, Math.min(1, input.roll));
    // Pull back (Down / S) climbs, like a real stick; Up pushes the nose down.
    input.pitch = (down ? 1 : 0) - (up ? 1 : 0) + (input.mousePitch || 0);
    input.pitch = Math.max(-1, Math.min(1, input.pitch));
    input.throttleUp = keys.has('shift');
    input.throttleDown = keys.has('control');
    input.brake = keys.has(' ');
    return input;
  };
  input.takePressed = (key) => {
    if (!input.pressed.has(key)) return false;
    input.pressed.delete(key);
    return true;
  };
  input.clearPressed = () => input.pressed.clear();
  return input;
}

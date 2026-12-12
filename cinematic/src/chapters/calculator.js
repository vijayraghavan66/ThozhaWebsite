// Local demo state. No eval, OS integration or native accessibility calls.
export function createCalculator() {
  let left = '', right = '', multiply = false, result = null;
  return {
    get display() { return result ?? (multiply ? `${left} × ${right}`.trimEnd() : left || '0'); },
    press(key) {
      if (key === '=' && multiply && right !== '') result = String(Number(left) * Number(right));
      else if (key === '×' && left !== '' && !multiply) multiply = true;
      else if (/^[0-9]$/.test(key) && result === null) { if (multiply) right += key; else left += key; }
      return this.display;
    },
  };
}

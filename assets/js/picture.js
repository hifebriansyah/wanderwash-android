// The before and after picture: drawn here, then given to the share screen of the phone, or saved by the browser.

const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Avenir Next", "Segoe UI", Roboto, sans-serif';

/** shoot(dirty) draws the thing and gives the canvas it is on. */
export function makePicture(w, h, spec, shoot) {
  const foot = 130, gap = 10, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = w; c.height = h * 2 + gap + foot;
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, c.width, c.height);
  [[true, 0, 'Before'], [false, h + gap, 'After']].forEach(([dirty, y, word]) => {
    const sky = g.createLinearGradient(0, y, 0, y + h);
    for (const [k, color] of [[0, '#a9dde6'], [0.42, '#d3eeea'], [0.72, '#fdf1d4'], [1, '#f6dfb4']]) sky.addColorStop(k, color);
    g.fillStyle = sky; g.fillRect(0, y, w, h);
    g.drawImage(shoot(dirty), 0, y, w, h);
    g.font = `700 34px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'center';
    const wide = g.measureText(word).width + 48;
    g.fillStyle = dirty ? '#17414a' : '#ffc933'; g.beginPath(); g.roundRect(28, y + 28, wide, 60, 30); g.fill();
    g.fillStyle = dirty ? '#fffdf6' : '#17414a'; g.fillText(word, 28 + wide / 2, y + 59);
  });
  const mid = c.height - foot / 2;
  g.fillStyle = '#17414a'; g.textAlign = 'left'; g.font = `800 48px ${FONT}`; g.fillText('Wanderwash', 36, mid);
  g.textAlign = 'right'; g.font = `600 32px ${FONT}`; g.fillText(`${spec.name}, ${spec.land}`, w - 36, mid);
  return c;
}

export async function givePicture(canvas, name) {
  if (window.WanderwashShell?.share) return window.WanderwashShell.share(canvas.toDataURL('image/jpeg', 0.9).split(',')[1], name);
  if (window.webkit?.messageHandlers?.share) return window.webkit.messageHandlers.share.postMessage(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]);
  const blob = await new Promise((go) => canvas.toBlob(go, 'image/jpeg', 0.9)), file = new File([blob], name, { type: 'image/jpeg' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } // closed by the person
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

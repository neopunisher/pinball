// A browser may take the graphics card away from a page: a phone that needs the memory, a driver that starts anew. Whatever was
// drawn there is gone then, on canvases too.

/** Stay dark until the card is back, and have everything drawn again(). Some browsers never give it back: then the page starts afresh. */
export function whenLost(canvas, again) {
  let [timer, seconds] = [0, 0];
  canvas.addEventListener('webglcontextlost', () => {
    canvas.style.visibility = 'hidden'; // it would be white
    seconds = 0;
    timer = setInterval(() => { if (!document.hidden && ++seconds > 8) location.reload(); }, 1000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearInterval(timer);
    canvas.style.visibility = '';
    again();
  });
}

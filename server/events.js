// Live updates: tells open browser pages "something changed, refresh now",
// so a new report shows up on the Fix First board the moment it arrives, and
// again the moment the AI has triaged it.
//
// The message carries no report data (only a type), so it is safe to send to
// every signed-in user; each page then asks the API for what it may see.

const { EventEmitter } = require('node:events');

const HEARTBEAT_MS = 25000;

function createEvents() {
  const bus = new EventEmitter();
  bus.setMaxListeners(0);

  // type: 'report' | 'triage-start' | 'triage-done' | 'status' | 'ai' | 'briefing'
  function changed(type) {
    bus.emit('change', type);
  }

  function on(fn) {
    bus.on('change', fn);
    return () => bus.off('change', fn);
  }

  // Express handler for GET /api/events (Server-Sent Events).
  function stream(req, res) {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 3000\n\n');
    const off = on(type => res.write(`data: ${JSON.stringify({ type })}\n\n`));
    const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
    req.on('close', () => {
      off();
      clearInterval(heartbeat);
    });
  }

  return { changed, on, stream };
}

module.exports = { createEvents };

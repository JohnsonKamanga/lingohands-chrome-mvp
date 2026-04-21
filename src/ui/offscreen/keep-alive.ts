// Keep-alive script for MV3 service worker
// This minimal offscreen document keeps the service worker alive during long meetings
console.log('LingoHands offscreen keep-alive document loaded');

// Periodically send a message to maintain connection
setInterval(() => {
  // This empty interval keeps the document active
}, 30000);

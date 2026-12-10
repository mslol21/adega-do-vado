// Always use the current deployment's HTML and assets without forcing disruptive reloads.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names.filter(name => name.startsWith('adega-do-vado-')).map(name => caches.delete(name))
    );
    await self.clients.claim();
  })());
});
// No HTML fallback for JavaScript requests, no stale HTML shell cache, and no forced tab.navigate().

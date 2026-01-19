const CACHE_NAME = 'operations-hub-v1';
const DYNAMIC_CACHE = 'operations-hub-dynamic-v1';

// Core files to cache immediately
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/operations-pwa.jsx',
  '/manifest.json'
];

// Install event - cache core assets
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[Service Worker] Caching core assets');
        return cache.addAll(CORE_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(name => name !== CACHE_NAME && name !== DYNAMIC_CACHE)
            .map(name => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome extensions and non-http(s) requests
  if (!request.url.startsWith('http')) {
    return;
  }

  event.respondWith(
    caches.match(request)
      .then(cachedResponse => {
        // Return cached response if found
        if (cachedResponse) {
          return cachedResponse;
        }

        // Otherwise fetch from network
        return fetch(request)
          .then(networkResponse => {
            // Clone the response
            const responseToCache = networkResponse.clone();

            // Cache successful responses
            if (networkResponse.status === 200) {
              caches.open(DYNAMIC_CACHE)
                .then(cache => {
                  cache.put(request, responseToCache);
                });
            }

            return networkResponse;
          })
          .catch(error => {
            console.error('[Service Worker] Fetch failed:', error);
            
            // Return offline page for navigation requests
            if (request.mode === 'navigate') {
              return caches.match('/');
            }
            
            throw error;
          });
      })
  );
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  console.log('[Service Worker] Background sync:', event.tag);
  
  if (event.tag === 'sync-jobs') {
    event.waitUntil(syncJobs());
  } else if (event.tag === 'sync-inventory') {
    event.waitUntil(syncInventory());
  }
});

async function syncJobs() {
  try {
    // Retrieve pending job updates from IndexedDB
    const db = await openDatabase();
    const pendingUpdates = await getPendingUpdates(db, 'jobs');
    
    // Send updates to server
    for (const update of pendingUpdates) {
      await fetch('/api/jobs/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update)
      });
      
      // Remove from pending queue
      await removePendingUpdate(db, 'jobs', update.id);
    }
    
    console.log('[Service Worker] Jobs synced successfully');
  } catch (error) {
    console.error('[Service Worker] Job sync failed:', error);
    throw error;
  }
}

async function syncInventory() {
  try {
    const db = await openDatabase();
    const pendingUpdates = await getPendingUpdates(db, 'inventory');
    
    for (const update of pendingUpdates) {
      await fetch('/api/inventory/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update)
      });
      
      await removePendingUpdate(db, 'inventory', update.id);
    }
    
    console.log('[Service Worker] Inventory synced successfully');
  } catch (error) {
    console.error('[Service Worker] Inventory sync failed:', error);
    throw error;
  }
}

// Push notifications
self.addEventListener('push', (event) => {
  console.log('[Service Worker] Push received');
  
  let data = { title: 'Operations Hub', body: 'New notification' };
  
  if (event.data) {
    data = event.data.json();
  }
  
  const options = {
    body: data.body,
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    vibrate: [200, 100, 200],
    data: data.data || {},
    actions: data.actions || []
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification clicked:', event.action);
  
  event.notification.close();
  
  // Handle notification actions
  const urlToOpen = event.notification.data.url || '/';
  
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(windowClients => {
        // Check if there's already a window open
        for (let client of windowClients) {
          if (client.url === urlToOpen && 'focus' in client) {
            return client.focus();
          }
        }
        
        // Open new window if none found
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

// IndexedDB helpers for offline queue
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('OperationsHubDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains('pendingJobs')) {
        db.createObjectStore('pendingJobs', { keyPath: 'id', autoIncrement: true });
      }
      
      if (!db.objectStoreNames.contains('pendingInventory')) {
        db.createObjectStore('pendingInventory', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
}

function getPendingUpdates(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([`pending${capitalize(storeName)}`], 'readonly');
    const store = transaction.objectStore(`pending${capitalize(storeName)}`);
    const request = store.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function removePendingUpdate(db, storeName, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([`pending${capitalize(storeName)}`], 'readwrite');
    const store = transaction.objectStore(`pending${capitalize(storeName)}`);
    const request = store.delete(id);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
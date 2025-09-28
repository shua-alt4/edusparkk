// EduSpark Service Worker for Offline Functionality - Optimized for 1GB
const CACHE_NAME = 'eduspark-v2.0.0';
const STATIC_CACHE = 'eduspark-static-v2.0.0';
const DYNAMIC_CACHE = 'eduspark-dynamic-v2.0.0';
const QUIZ_CACHE = 'eduspark-quiz-v2.0.0';
const MAX_CACHE_SIZE = 900 * 1024 * 1024; // 900MB limit (leaving 100MB buffer)

// Core files to cache for offline use (most essential)
const STATIC_FILES = [
  '/',
  '/index.html',
  '/manifest.json',
  // Only cache the most essential components for initial load
  '/App.tsx',
  '/styles/globals.css'
];

// Secondary files to cache after initial install (lower priority)
const SECONDARY_FILES = [
  '/components/Dashboard.tsx',
  '/components/QuizGame.tsx',
  '/components/MultilingualQuiz.tsx',
  '/components/MultilingualDashboard.tsx',
  '/components/QuizResults.tsx',
  '/components/Header.tsx',
  '/components/Navigation.tsx',
  '/components/HomePage.tsx',
  '/components/OfflineManager.tsx',
  '/components/InteractiveQuiz.tsx',
  '/components/BadgesPage.tsx',
  '/components/Achievements.tsx',
  '/components/Leaderboard.tsx',
  '/components/ProgressReport.tsx'
];

// Install event - cache static assets with size management
self.addEventListener('install', (event) => {
  console.log('[SW] Installing Service Worker for 1GB rural optimization');
  event.waitUntil(
    Promise.all([
      // Cache core files first
      caches.open(STATIC_CACHE)
        .then((cache) => {
          console.log('[SW] Caching core static files');
          return cache.addAll(STATIC_FILES);
        }),
      // Cache secondary files with error handling
      caches.open(STATIC_CACHE)
        .then((cache) => {
          console.log('[SW] Caching secondary files');
          return Promise.allSettled(
            SECONDARY_FILES.map(file => 
              cache.add(file).catch(err => 
                console.warn(`[SW] Failed to cache ${file}:`, err)
              )
            )
          );
        })
    ])
    .catch((error) => {
      console.error('[SW] Failed to cache files:', error);
    })
  );
  // Force the waiting service worker to become the active service worker
  self.skipWaiting();
});

// Activate event - clean up old caches and manage storage
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Service Worker with storage management');
  event.waitUntil(
    Promise.all([
      // Clean up old caches
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (![STATIC_CACHE, DYNAMIC_CACHE, QUIZ_CACHE].includes(cacheName)) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      }),
      // Check and manage storage usage
      checkStorageUsage()
    ])
  );
  // Ensure the service worker takes control immediately
  return self.clients.claim();
});

// Fetch event - serve from cache when offline
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension and other non-http requests
  if (!event.request.url.startsWith('http')) {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then(async (cachedResponse) => {
        // Return cached version if available
        if (cachedResponse) {
          return cachedResponse;
        }

        // For offline mode, try to serve essential content
        if (!navigator.onLine) {
          return handleOfflineRequest(event.request);
        }

        // Otherwise, fetch from network with storage-aware caching
        try {
          const networkResponse = await fetch(event.request);
          
          // Don't cache non-successful responses
          if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            return networkResponse;
          }

          // Clone the response since it can only be consumed once
          const responseToCache = networkResponse.clone();

          // Cache dynamic content with storage management
          if (shouldCacheDynamically(event.request)) {
            // Check storage before caching
            const estimate = await navigator.storage.estimate();
            if (!estimate.usage || estimate.usage < MAX_CACHE_SIZE * 0.9) {
              caches.open(DYNAMIC_CACHE)
                .then((cache) => {
                  cache.put(event.request, responseToCache);
                })
                .catch(err => console.warn('[SW] Cache storage failed:', err));
            }
          }

          return networkResponse;
        } catch (error) {
          return handleOfflineRequest(event.request);
        }
      })
  );

// Handle offline requests with fallbacks
async function handleOfflineRequest(request) {
  // For documents, serve the cached app shell
  if (request.destination === 'document') {
    const cachedApp = await caches.match('/index.html');
    if (cachedApp) return cachedApp;
  }
  
  // For images, return a small SVG placeholder
  if (request.destination === 'image') {
    return new Response(
      '<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#e5e7eb"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="#9ca3af" font-size="12">📚</text></svg>',
      { 
        headers: { 
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'no-cache'
        } 
      }
    );
  }
  
  // For other requests, return a network error
  return new Response('Offline - Content not available', { 
    status: 503, 
    statusText: 'Service Unavailable' 
  });
}
});

// Storage management functions
async function checkStorageUsage() {
  try {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      const usedMB = Math.round((estimate.usage || 0) / (1024 * 1024));
      const quotaMB = Math.round((estimate.quota || 0) / (1024 * 1024));
      
      console.log(`[SW] Storage: ${usedMB}MB used of ${quotaMB}MB available`);
      
      // If using more than 80% of our 1GB limit, clean up
      if (estimate.usage && estimate.usage > MAX_CACHE_SIZE * 0.8) {
        await cleanupOldCaches();
      }
    }
  } catch (error) {
    console.error('[SW] Failed to check storage:', error);
  }
}

async function cleanupOldCaches() {
  console.log('[SW] Cleaning up old cached content to free space');
  
  try {
    const cache = await caches.open(DYNAMIC_CACHE);
    const requests = await cache.keys();
    
    // Remove oldest 25% of dynamic cache
    const toDelete = requests.slice(0, Math.floor(requests.length * 0.25));
    
    await Promise.all(toDelete.map(request => {
      console.log(`[SW] Removing old cached item: ${request.url}`);
      return cache.delete(request);
    }));
    
    console.log(`[SW] Cleaned up ${toDelete.length} cached items`);
  } catch (error) {
    console.error('[SW] Failed to cleanup caches:', error);
  }
}

// Helper function to determine if content should be cached dynamically
function shouldCacheDynamically(request) {
  const url = request.url;
  
  // Don't cache large images to save space
  if (request.destination === 'image') {
    // Only cache small images (like avatars, icons)
    return url.includes('w=150') || url.includes('w=100') || url.includes('icon') || url.includes('avatar');
  }
  
  // Cache essential external resources only
  if (url.includes('fonts.googleapis.com')) {
    return true; // Fonts are small and essential
  }
  
  // Don't cache other external resources to save space
  return false;
}

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync triggered:', event.tag);
  
  if (event.tag === 'quiz-submission') {
    event.waitUntil(syncQuizData());
  }
  
  if (event.tag === 'user-progress') {
    event.waitUntil(syncUserProgress());
  }
});

// Sync quiz data when back online
async function syncQuizData() {
  try {
    // Get pending quiz submissions from IndexedDB or localStorage
    const pendingQuizzes = JSON.parse(localStorage.getItem('pending-quizzes') || '[]');
    
    for (const quiz of pendingQuizzes) {
      // In a real app, you'd send this to your server
      console.log('[SW] Syncing quiz data:', quiz);
      // Remove from pending after successful sync
    }
    
    // Clear pending quizzes after sync
    localStorage.removeItem('pending-quizzes');
    console.log('[SW] Quiz data sync completed');
  } catch (error) {
    console.error('[SW] Failed to sync quiz data:', error);
  }
}

// Sync user progress when back online
async function syncUserProgress() {
  try {
    const userProgress = JSON.parse(localStorage.getItem('eduspark-user') || '{}');
    // In a real app, you'd send this to your server
    console.log('[SW] Syncing user progress:', userProgress);
  } catch (error) {
    console.error('[SW] Failed to sync user progress:', error);
  }
}

// Push notification handling (for future features)
self.addEventListener('push', (event) => {
  console.log('[SW] Push message received');
  
  const options = {
    body: event.data ? event.data.text() : 'New quiz available!',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'explore',
        title: 'Start Quiz',
        icon: '/icons/checkmark.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/icons/xmark.png'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification('EduSpark', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification click received');
  
  event.notification.close();
  
  if (event.action === 'explore') {
    event.waitUntil(
      clients.openWindow('/dashboard')
    );
  }
});

// Handle messages from the main thread
self.addEventListener('message', (event) => {
  console.log('[SW] Message received:', event.data);
  
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'GET_VERSION') {
    event.ports[0].postMessage({ version: CACHE_NAME });
  }
});
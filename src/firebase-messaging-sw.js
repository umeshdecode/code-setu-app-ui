// Handles FCM background messages (app not focused / tab closed). Registered
// separately from the Angular service worker (ngsw-worker.js), which already
// owns the "/" scope for app-shell caching - this one only exists for push.
//
// Firebase web config is public (not a secret); it is injected here at build
// time is NOT possible for a static file, so it is read from the same env.js
// the rest of the app uses, loaded via importScripts below.
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');
importScripts('/assets/env.js');

if (self.env && self.env.FIREBASE_API_KEY) {
  firebase.initializeApp({
    apiKey: self.env.FIREBASE_API_KEY,
    projectId: self.env.FIREBASE_PROJECT_ID,
    messagingSenderId: self.env.FIREBASE_MESSAGING_SENDER_ID,
    appId: self.env.FIREBASE_APP_ID,
  });

  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = (payload.notification && payload.notification.title) || 'CargoSetu';
    const body = (payload.notification && payload.notification.body) || '';
    self.registration.showNotification(title, {
      body,
      icon: '/assets/images/APP_Icon.png',
      data: payload.data || {},
    });
  });
}

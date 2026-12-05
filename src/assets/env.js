(function (window) {
  window["env"] = window["env"] || {};
  window["env"]["CARGO_SETU"] = "https://code-setu-app.onrender.com";
  window["env"]["GOOGLE_MAPS_API_KEY"] = "AIzaSyBJMMItJT9bMQlbJK8RnXhHi5rLrICje0s";
  window["env"]["GOOGLE_CLIENT_ID"] = "650599731559-ndkcel7s9ele3sad1d3852jocqsc52jh.apps.googleusercontent.com";
  // Firebase web config - these are public client identifiers, not secrets
  // (the server-side service account used to SEND push is a backend-only env var).
  // Fill in from the Firebase console once the project exists; left blank for now
  // so PushNotificationService degrades gracefully instead of the app crashing.
  window["env"]["FIREBASE_API_KEY"] = "";
  window["env"]["FIREBASE_PROJECT_ID"] = "";
  window["env"]["FIREBASE_MESSAGING_SENDER_ID"] = "";
  window["env"]["FIREBASE_APP_ID"] = "";
  window["env"]["FIREBASE_VAPID_KEY"] = "";
}(this));

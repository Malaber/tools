// Preserve legacy v1 invitation fragments without ever sending them to a server.
const destination = new URL('/gift-draw/', location.origin);
destination.hash = location.hash;
document.getElementById('destination').href = destination.href;
location.replace(destination.href);

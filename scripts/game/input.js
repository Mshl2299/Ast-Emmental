// Keyboard, mouse/touch handlers
// DOM EventListeners should be in dom.js

// Keyboard inputs
export let keys = [];

window.addEventListener("keydown", (e) => { 
    keys[e.key.toLowerCase()] = true; 
});
window.addEventListener("keyup", (e) => { 
    delete keys[e.key.toLowerCase()]; 
});
// The welcome screen reflects the existing verified connection indicator.
// It never receives, saves or validates the GitHub key.
const connected = document.getElementById('connected');
const welcome = document.getElementById('welcomeView');
const login = document.getElementById('welcomeConnect');
const github = document.getElementById('githubOpen');
const main = welcome.closest('main');
const replay = document.getElementById('welcomeReplay');
// Explicit motion exception for Noomi only.
let pending = 0;
let shown = false;

function stop() {
  cancelAnimationFrame(pending);
  welcome.classList.remove('welcome-motion');
}

function play() {
  stop();
  if (!shown || document.hidden) return;
  // Wait for the newly visible frame to paint, including on iOS resume.
  pending = requestAnimationFrame(() => {
    pending = requestAnimationFrame(() => {
      if (!shown || document.hidden || !welcome.getClientRects().length) return;
      const motion = document.getElementById('welcomeDogMotion');
      const scale = document.getElementById('welcomeDogScale');
      if (!motion.beginElement || !scale.beginElement) return;
      welcome.classList.add('welcome-motion');
      try {
        motion.beginElement();
        scale.beginElement();
      } catch {
        stop();
      }
    });
  });
}

function showWelcome() {
  if (shown === connected.hidden) return;
  shown = connected.hidden;
  main.classList.toggle('welcome-active', shown);
  welcome.hidden = !shown;
  if (shown) play();
  else stop();
  window.scrollTo(0, 0);
}

replay.addEventListener('click', () => play());
window.addEventListener('pageshow', () => play());
document.addEventListener('visibilitychange', () => play());
window.addEventListener('message', event => {
  if (event.source === window.parent && event.origin === location.origin && event.data === 'weekly-active') play();
});
login.addEventListener('click', () => github.click());
new MutationObserver(showWelcome).observe(connected, {attributes:true, attributeFilter:['hidden']});
showWelcome();

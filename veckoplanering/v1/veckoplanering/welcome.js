// The welcome screen reflects the existing verified connection indicator.
// It never receives, saves or validates the GitHub key.
const connected = document.getElementById('connected');
const welcome = document.getElementById('welcomeView');
const login = document.getElementById('welcomeConnect');
const github = document.getElementById('githubOpen');
const main = welcome.closest('main');
let shown = false;

function showWelcome() {
  const show = connected.hidden;
  if (show === shown) return;
  shown = show;
  main.classList.toggle('welcome-active', show);
  welcome.hidden = !show;
  welcome.classList.remove('welcome-motion');
  if (show && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const motion = document.getElementById('welcomeDogMotion');
    const scale = document.getElementById('welcomeDogScale');
    if (typeof motion.beginElement === 'function' && typeof scale.beginElement === 'function') {
      welcome.classList.add('welcome-motion');
      requestAnimationFrame(() => {
        if (shown && welcome.classList.contains('welcome-motion')) {
          motion.beginElement();
          scale.beginElement();
        }
      });
    }
  }
  window.scrollTo(0, 0);
}

login.addEventListener('click', () => github.click());
new MutationObserver(showWelcome).observe(connected, {attributes:true, attributeFilter:['hidden']});
showWelcome();

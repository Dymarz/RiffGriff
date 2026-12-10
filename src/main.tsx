import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { applyTheme } from './lib/theme';
import { applyLang } from './lib/i18n';
import { tryResume } from './lib/resume';
import './styles.css';
import './themes/fonts.css';
import './themes/manuscript.css';
import './themes/amp.css';

applyTheme();
applyLang();
registerSW({ immediate: true });
void tryResume();
const root = document.getElementById('app')!;
root.replaceChildren(); // index.html's static intro (for crawlers) gives way to the app
render(<App />, root);

import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { applyTheme } from './lib/theme';
import { applyLang } from './lib/i18n';
import './styles.css';
import './themes/fonts.css';
import './themes/manuscript.css';
import './themes/amp.css';

applyTheme();
applyLang();
registerSW({ immediate: true });
render(<App />, document.getElementById('app')!);

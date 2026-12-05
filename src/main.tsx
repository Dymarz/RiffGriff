import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';
import { applyTheme } from './lib/theme';
import './styles.css';
import './themes/fonts.css';
import './themes/manuscript.css';
import './themes/amp.css';
import './themes/spruce.css';

applyTheme();
registerSW({ immediate: true });
render(<App />, document.getElementById('app')!);

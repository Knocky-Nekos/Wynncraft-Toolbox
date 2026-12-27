import { render } from 'solid-js/web';
import App from './App';
import './index.css';

const dayFirst = (locales?: Intl.LocalesArgument): Intl.LocalesArgument =>
	locales === undefined || (Array.isArray(locales) && locales.length === 0) ? 'en-GB' : locales;

const nativeToDateString = Date.prototype.toLocaleDateString;
Date.prototype.toLocaleDateString = function (locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
	return nativeToDateString.call(this, dayFirst(locales), options);
};
const nativeToDateTimeString = Date.prototype.toLocaleString;
Date.prototype.toLocaleString = function (locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
	return nativeToDateTimeString.call(this, dayFirst(locales), options);
};

const root = document.getElementById('root');
const isNested = (() => {
	try { return window.self !== window.top; } catch { return true; }
})();
if (isNested) {
	if (root) root.remove();
} else {
	if (import.meta.env.DEV && !(root instanceof HTMLElement)) {
		throw new Error('Root element not found. Did you forget to add it to your index.html?');
	}
	render(() => <App />, root!);
}
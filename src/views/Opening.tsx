// "The folder is being opened": a spinner with text, on the start page and the Resume screen.
import { t } from '../lib/i18n';

export function Opening({ text }: { text?: string }) {
  return (
    <p class="opening" role="status">
      <span class="spinner" aria-hidden="true" />
      {text ?? t().start.reading}
    </p>
  );
}

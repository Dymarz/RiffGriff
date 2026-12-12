// Shown after a reload when the folder that was open can't be opened again without a click (Firefox, or
// Chrome asks for access again): one button opens it, and you stay on the page you were on.
import { useState } from 'preact/hooks';
import { displayTitle } from '../lib/library';
import { route, type Route } from '../lib/router';
import { resumeWithClick, skipResume, type ResumeState } from '../lib/resume';
import { Logo } from './Logo';
import { FolderIcon } from './Chrome';
import { Opening } from './Opening';
import { t } from '../lib/i18n';

type Offer = Extract<ResumeState, { state: 'offer' }>;

/** The page you were on, for "You were in: …". */
function whereLabel(r: Route): string | null {
  const nav = t().nav;
  if (r.name === 'song' || r.name === 'edit') return displayTitle(r.path);
  if (r.name === 'settings') return t().settings.title;
  if (r.name === 'info') return null;
  return nav[r.name];
}

function useResume(offer: Offer) {
  const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      await resumeWithClick();
    } finally {
      setBusy(false);
    }
  };
  const L = t().resume;
  const S = t().start;
  return {
    busy,
    open,
    where: whereLabel(route.value),
    text: offer.source.reopens ? L.textReopen(offer.name) : L.textPick(offer.name),
    button: offer.source.reopens ? S.openNamed(offer.name) : S.chooseAgain(offer.name),
  };
}

/** Title, where you were, text, the open button and the way out. */
function ResumeBody({ offer }: { offer: Offer }) {
  const r = useResume(offer);
  const L = t().resume;
  return (
    <div class="resume-body">
      <h1>{L.title}</h1>
      {r.where && <p class="resume-where muted">{L.where(r.where)}</p>}
      <p>{r.text}</p>
      {r.busy ? (
        <Opening />
      ) : (
        <button class="primary big" onClick={() => void r.open()}>
          <FolderIcon />
          {r.button}
        </button>
      )}
      {offer.error && (
        <div class="notice error" role="alert">
          {offer.error}
        </div>
      )}
      <p>
        <a
          href="#/why"
          onClick={() => {
            skipResume();
          }}
        >
          {L.toStart}
        </a>
      </p>
    </div>
  );
}

export function Resume({ offer }: { offer: Offer }) {
  return (
    <div class="resume">
      <div class="resume-card">
        <Logo size={56} />
        <ResumeBody offer={offer} />
      </div>
    </div>
  );
}

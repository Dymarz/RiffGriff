// Browser file dialogs and downloads that don't depend on the open folder.

/** Offers library.json as a download. */
export function downloadLibrary(text: string, folderName: string): void {
  download(new Blob([text], { type: 'application/json' }), `library-${folderName.replace(/[^\w.-]+/g, '_')}.json`);
}

/** Offers data as a download under a file name. */
export function download(data: Blob, fileName: string): void {
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Lets the user pick a JSON file and calls `onChosen` with it. Call from a click. */
export function chooseJsonFile(onChosen: (file: File) => void): void {
  chooseFiles({ accept: '.json,application/json' }, (input) => {
    const file = input.files?.[0];
    if (file) onChosen(file);
  });
}

const CHOOSER = 'data-riffgriff-chooser';

/**
 * Opens a file dialog through a hidden input that stays in the document until files arrive. There is no
 * reliable "cancelled" signal: a `cancel` event can come before the files (seen in Firefox), so it is ignored,
 * and an input left over from a cancelled dialog is removed when the next one opens.
 */
export function chooseFiles(
  props: { webkitdirectory?: boolean; multiple?: boolean; accept?: string },
  onChange: (input: HTMLInputElement) => void,
): void {
  document.querySelectorAll(`input[${CHOOSER}]`).forEach((el) => el.remove());
  const input = document.createElement('input');
  input.type = 'file';
  input.hidden = true;
  input.setAttribute(CHOOSER, '');
  input.webkitdirectory = props.webkitdirectory ?? false;
  input.multiple = props.multiple ?? false;
  if (props.accept) input.accept = props.accept;
  input.addEventListener('change', () => {
    input.remove();
    onChange(input);
  });
  document.body.append(input);
  input.click();
}

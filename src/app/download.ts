/** Hands the browser a file to save. */
export function saveFile(name: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Some browsers start the download after click() returns; free the URL a little later.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

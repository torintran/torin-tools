/** Saves data made on this page as a file. Nothing leaves the browser. */
export function download(data: Blob | string, name: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

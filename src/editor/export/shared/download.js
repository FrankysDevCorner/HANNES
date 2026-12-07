export function downloadBlob(blob, name, revokeDelay = 1000) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), revokeDelay);
}

export function downloadBytes(bytes, name, mime = "application/octet-stream") {
  downloadBlob(new Blob([bytes], { type: mime }), name, 60000);
}

export function downloadJSON(value, name) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  downloadBlob(blob, name, 1000);
}

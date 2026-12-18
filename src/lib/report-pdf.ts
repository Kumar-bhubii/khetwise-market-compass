/**
 * Turns the report laid out on the page into an A4 PDF. Each [data-pdf-block] is drawn by the
 * browser (so Hindi and Bengali text is shaped correctly) and placed whole, never cut across pages.
 */
export async function renderReportPdf(root: HTMLElement): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas-pro"), import("jspdf")]);
  await document.fonts.ready;
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const margin = 10;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const width = pageWidth - margin * 2;
  const usable = pageHeight - margin * 2;
  let y = margin;
  const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-pdf-block]"));
  if (blocks.length === 0) throw new Error("empty report");
  for (const block of blocks) {
    const canvas = await html2canvas(block, { scale: 2, backgroundColor: "#ffffff", logging: false });
    if (canvas.width === 0 || canvas.height === 0) continue;
    let w = width;
    let h = (canvas.height / canvas.width) * width;
    if (h > usable) {
      w = (usable / h) * width;
      h = usable;
    }
    if (y + h > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", margin, y, w, h);
    y += h + 3;
  }
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setTextColor(120);
    pdf.text(`AgriSmart · ${i} / ${pages}`, pageWidth / 2, pageHeight - 4, { align: "center" });
  }
  return pdf.output("blob");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Share sheet on phones (so iPhones can "Save to Files"), a normal download elsewhere. */
export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}

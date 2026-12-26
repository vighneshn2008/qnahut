/** A4 in points, the unit of a PDF. */
const WIDTH = 595.28;
const HEIGHT = 841.89;

/**
 * A PDF with one A4 page for each JPEG, which fills it: `{ bytes, width, height }`, the size
 * in pixels. A PDF is a list of numbered objects, and a table of where each one starts.
 */
export function pdfOf(pictures) {
  const encoder = new TextEncoder();
  const parts = [];
  const starts = [];
  let length = 0;

  function write(part) {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part;
    parts.push(bytes);
    length += bytes.length;
  }
  function writeObject(...body) {
    starts.push(length);
    write(`${starts.length} 0 obj\n`);
    body.forEach(write);
    write('\nendobj\n');
  }

  // After the first two objects, every page takes three: itself, what is on it, its picture.
  const pageAt = (index) => 3 + index * 3;
  write('%PDF-1.4\n');
  writeObject('<< /Type /Catalog /Pages 2 0 R >>');
  const kids = pictures.map((_, index) => `${pageAt(index)} 0 R`).join(' ');
  writeObject(`<< /Type /Pages /Kids [${kids}] /Count ${pictures.length} >>`);
  pictures.forEach(({ bytes, width, height }, index) => {
    const page = pageAt(index);
    const content = `q ${WIDTH} 0 0 ${HEIGHT} 0 0 cm /Card Do Q`;
    writeObject(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDTH} ${HEIGHT}] ` +
        `/Contents ${page + 1} 0 R /Resources << /XObject << /Card ${page + 2} 0 R >> >> >>`,
    );
    writeObject(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    writeObject(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} ` +
        '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ' +
        `/Length ${bytes.length} >>\nstream\n`,
      bytes,
      '\nendstream',
    );
  });

  const table = length;
  const count = starts.length + 1;
  const rows = starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('');
  write(`xref\n0 ${count}\n0000000000 65535 f \n${rows}`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

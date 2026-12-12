const ELECTRIC_BLUE = [11, 99, 214];
const GOLDEN_AMBER = [245, 158, 11];

export const drawHarixDocumentBrand = (doc, { x = 14, y = 8, inverse = true, tagline = '' } = {}) => {
  const blue = ELECTRIC_BLUE;
  const amber = GOLDEN_AMBER;

  doc.setLineWidth(1.5);
  doc.setDrawColor(...blue);
  doc.line(x, y, x, y + 10);
  doc.line(x, y + 5, x + 5, y + 5);
  doc.line(x + 5, y + 2, x + 5, y + 8);
  doc.setDrawColor(...amber);
  doc.line(x + 7, y + 2, x + 12, y);
  doc.line(x + 12, y, x + 12, y + 8);
  doc.line(x + 7, y + 10, x + 12, y + 8);
  doc.setFillColor(...amber);
  doc.circle(x + 14, y + 1, 0.8, 'F');

  doc.setTextColor(...blue);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('HARIX TECH', x + 18, y + 4.5);
  doc.setTextColor(...amber);
  doc.setFontSize(6.5);
  doc.text('SOLUTIONS', x + 18, y + 9);

  if (tagline) {
    doc.setTextColor(226, 232, 240);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(tagline, x + 18, y + 14);
  }
};

export const harixBrandColors = { electricBlue: ELECTRIC_BLUE, goldenAmber: GOLDEN_AMBER };

// Utility to parse uploaded files (PDFs, TXT, CSV, JSON, etc.)
// and extract health metrics, lab values, and text summaries directly in the browser.

/**
 * Extract all text from a PDF file across all pages dynamically
 */
async function extractTextFromPdf(file) {
  try {
    // Dynamic import to prevent blocking top-level bundle evaluation
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const pdfjsWorker = (await import('pdfjs-dist/legacy/build/pdf.worker.mjs?url')).default;

    if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
    }

    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      useSystemFonts: true,
      isEvalSupported: false
    });
    const pdf = await loadingTask.promise;
    let fullText = '';

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageStrings = textContent.items
        .map(item => item.str)
        .filter(str => Boolean(str && str.trim()));
      
      fullText += `--- Page ${pageNum} ---\n` + pageStrings.join(' ') + '\n\n';
    }

    return fullText;
  } catch (err) {
    console.error('PDF text extraction error:', err);
    return `[PDF extraction notice: ${err.message}]`;
  }
}

/**
 * Main extractor function for any uploaded file
 */
export async function extractMetricsFromFile(file) {
  const fileName = file.name || 'document';
  const fileSizeKB = file.size ? (file.size / 1024).toFixed(1) : '0';
  const fileType = file.type || 'unknown';

  try {
    let rawText = '';
    const isPdf = fileName.toLowerCase().endsWith('.pdf') || fileType === 'application/pdf';
    const isTextLike = fileType.startsWith('text/') || 
                       fileName.endsWith('.txt') || 
                       fileName.endsWith('.csv') || 
                       fileName.endsWith('.json') || 
                       fileName.endsWith('.log') || 
                       fileName.endsWith('.md');

    if (isPdf) {
      rawText = await extractTextFromPdf(file);
    } else if (isTextLike) {
      rawText = await file.text();
    } else {
      // Other binary files
      rawText = `[File: ${fileName}, Size: ${fileSizeKB} KB, Type: ${fileType}]`;
    }

    // Filter non-empty lines and words
    const lines = (rawText || '').split(/\r?\n/).filter(l => l.trim().length > 0);
    const words = (rawText || '').trim().split(/\s+/).filter(Boolean);

    // Diagnostic & clinical metric patterns with reference ranges
    const metricPatterns = [
      { label: 'HbA1c', regex: /hba1c(?:\s*\(.*?\))?\s*(?:h|l)?\s*([0-9.]+\s*%?)/i, ref: '< 5.7 % (Normal)' },
      { label: 'Fasting Blood Sugar', regex: /(?:fasting\s*blood\s*sugar|fbs|glucose|sugar)\s*(?:h|l)?\s*([0-9.]+\s*(?:mg\/dl)?)/i, ref: '74 - 106 mg/dL' },
      { label: 'Total Cholesterol', regex: /(?:total\s*cholesterol|cholesterol)\s*(?:oxidase[^\n0-9]*)?\s*([0-9.]+\s*(?:mg\/dl)?)/i, ref: '< 200 mg/dL' },
      { label: 'Triglycerides', regex: /(?:triglycerides?)\s*(?:h|l)?\s*(?:[^\n0-9]*)?([0-9.]+\s*(?:mg\/dl)?)/i, ref: '< 150 mg/dL' },
      { label: 'Direct LDL', regex: /(?:direct\s*ldl|ldl)\s*(?:h|l)?\s*(?:[^\n0-9]*)?([0-9.]+\s*(?:mg\/dl)?)/i, ref: '< 100 mg/dL' },
      { label: 'HDL Cholesterol', regex: /(?:hdl\s*cholesterol|hdl)\s*(?:[^\n0-9]*)?([0-9.]+\s*(?:mg\/dl)?)/i, ref: '> 60 mg/dL' },
      { label: 'Hemoglobin', regex: /(?:hemoglobin|hb)\s*(?:colorimetric)?\s*([0-9.]+\s*(?:g\/dl)?)/i, ref: '13.0 - 16.5 g/dL' },
      { label: 'Total WBC Count', regex: /(?:total\s*wbc|wbc\s*count|wbc)\s*(?:[^\n0-9]*)?([0-9,.]+)/i, ref: '4,000 - 10,000 /cmm' },
      { label: 'Platelet Count', regex: /(?:platelet\s*count|platelets?)\s*(?:[^\n0-9]*)?([0-9,.]+)/i, ref: '150,000 - 410,000 /cmm' },
      { label: '25(OH) Vitamin D', regex: /(?:25\(oh\)\s*vitamin\s*d|vitamin\s*d)\s*(?:[^\n0-9]*)?([0-9.]+\s*(?:ng\/ml)?)/i, ref: '30 - 100 ng/mL' },
      { label: 'Vitamin B12', regex: /(?:vitamin\s*b12|b12)\s*(?:[^\n0-9<>]*)?([<>]?\s*[0-9.]+\s*(?:pg\/ml)?)/i, ref: '187 - 833 pg/mL' },
      { label: 'Homocysteine', regex: /(?:homocysteine)\s*,?\s*(?:serum)?\s*(?:h|l)?\s*([0-9.]+\s*(?:micromol\/l)?)/i, ref: '6.0 - 14.8 µmol/L' },
      { label: 'Total IgE', regex: /(?:ige|total\s*ige)\s*(?:h|l)?\s*([0-9.]+\s*(?:iu\/ml)?)/i, ref: '0 - 87 IU/mL' },
      { label: 'Serum Creatinine', regex: /(?:creatinine)\s*,?\s*(?:serum)?\s*([0-9.]+\s*(?:mg\/dl)?)/i, ref: '0.66 - 1.25 mg/dL' },
      { label: 'TSH (Thyroid)', regex: /(?:tsh)\s*[-–]?\s*(?:thyroid)?\s*(?:[^\n0-9]*)?([0-9.]+\s*(?:microiu\/ml)?)/i, ref: '0.35 - 4.94 µIU/mL' },
      { label: 'Urine Glucose', regex: /(?:urine\s*glucose)\s*(?:[^\n]*)?(present\s*\(\+*\)|absent|positive|negative)/i, ref: 'Absent' },
      { label: 'Blood Pressure', regex: /(?:bp|blood\s*pressure)\s*[:=-]?\s*([0-9]{2,3}\s*\/\s*[0-9]{2,3})/i, ref: '120/80 mmHg' },
    ];

    const extractedDataPoints = [];
    for (const p of metricPatterns) {
      const match = rawText.match(p.regex);
      if (match) {
        extractedDataPoints.push({
          name: p.label,
          value: match[1].trim(),
          ref: p.ref
        });
      }
    }

    return {
      fileName,
      fileSizeKB,
      fileType,
      lineCount: lines.length,
      wordCount: words.length,
      characterCount: rawText.length,
      extractedDataPoints,
      rawPreview: rawText.slice(0, 3000)
    };
  } catch (err) {
    console.warn('Extraction fallback notice:', err);
    return {
      fileName,
      fileSizeKB,
      fileType,
      lineCount: 1,
      wordCount: 1,
      characterCount: 0,
      extractedDataPoints: [],
      rawPreview: `[Uploaded report: ${fileName}]`
    };
  }
}

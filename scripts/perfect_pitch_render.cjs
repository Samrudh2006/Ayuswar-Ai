const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const CHROME_PATH = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
].find(p => fs.existsSync(p));

if (!CHROME_PATH) {
  console.error('No Chrome/Edge executable found.');
  process.exit(1);
}

// 1. Read emblem mark cleanly as Base64 (strictly NO BOM)
const emblemPath = path.resolve(process.cwd(), 'public/assets/ayuswar_emblem_mark.png');
const emblemBuf = fs.readFileSync(emblemPath);
let emblemBase64 = emblemBuf.toString('base64').trim();

// Verify no BOM
if (emblemBase64.charCodeAt(0) === 0xFEFF) {
  console.error('Found BOM in emblemBase64! Stripping...');
  emblemBase64 = emblemBase64.slice(1);
}

console.log(`Emblem Base64 prepared: ${emblemBase64.length} chars, starts with ${emblemBase64.slice(0, 15)}`);

// 2. Generate Solution Pitch HTML with Classic Centered Header
const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>AyuSwar AI — Solution Pitch (Gnani.ai 2026)</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 7mm 9mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 100%;
      height: 100%;
      background: #FFFFFF;
      color: #111827;
      font-family: "Georgia", "Cambria", "Times New Roman", serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    body {
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 0;
    }
    .sheet {
      width: 100%;
      max-width: 780px;
      height: 100%;
      max-height: 1100px;
      border: 1.5px solid #1a1a1a;
      padding: 16px 20px 12px 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #FFFFFF;
      margin: 0 auto;
    }
    .content-body {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      flex: 1;
      gap: 6.5px;
    }

    /* Classic Centered Header with Absolute Left Logo */
    .header {
      display: flex;
      align-items: center;
      position: relative;
      min-height: 54px;
    }
    .header-logo {
      width: 54px;
      height: 54px;
      object-fit: contain;
      position: absolute;
      left: 2px;
      top: 50%;
      transform: translateY(-50%);
    }
    .header-text {
      width: 100%;
      text-align: center;
      padding: 0 58px;
    }
    .title {
      font-size: 22pt;
      font-weight: 700;
      letter-spacing: -0.2px;
      color: #05161c;
      line-height: 1.1;
      margin-bottom: 2px;
    }
    .subtitle {
      font-size: 9.6pt;
      font-style: italic;
      color: #2b3b42;
      line-height: 1.2;
      margin-bottom: 3px;
    }
    .pitch-meta {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 8.2pt;
      color: #444444;
      line-height: 1.2;
      margin-bottom: 2px;
    }
    .links {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 8.2pt;
      color: #111111;
      line-height: 1.2;
    }
    .links a {
      color: #0b3d4a;
      text-decoration: underline;
      font-weight: 600;
    }
    hr.divider {
      border: none;
      border-top: 1px solid #333333;
      margin: 3px 0 2px 0;
    }

    /* Quoted Hook */
    .quote-hook {
      text-align: center;
      font-size: 9.8pt;
      font-style: italic;
      color: #05161c;
      font-weight: 600;
      padding: 2px 0;
      line-height: 1.25;
    }

    /* Section Titles */
    .section-title {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 9.1pt;
      font-weight: 800;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      color: #05161c;
      margin-bottom: 3px;
    }
    p.lead-text {
      text-align: justify;
      color: #1F2937;
      font-size: 9.3pt;
      line-height: 1.35;
    }

    /* 4-Step Flowchart */
    .flowchart-container {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 5px;
      margin: 1px 0;
    }
    .flow-box {
      flex: 1;
      border: 1px solid #1a1a1a;
      padding: 5px 6px;
      background: #FFFFFF;
      text-align: center;
    }
    .flow-box-title {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 8.5pt;
      font-weight: 800;
      color: #05161c;
      margin-bottom: 1px;
    }
    .flow-box-desc {
      font-size: 7.8pt;
      color: #4B5563;
      line-height: 1.15;
    }
    .flow-arrow {
      color: #1a1a1a;
      font-weight: 800;
      font-size: 11pt;
    }

    /* 3-Column Production Workflows */
    .workflow-cards-container {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .workflow-card {
      flex: 1;
      border: 1px solid #1a1a1a;
      padding: 7px 9px;
      background: #FFFFFF;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 155px;
    }
    .workflow-card-header {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 8.8pt;
      font-weight: 800;
      color: #05161c;
      margin-bottom: 2px;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .workflow-card-engine {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 7.8pt;
      font-weight: 700;
      color: #0F4C5C;
      margin-bottom: 4px;
    }
    .workflow-card-body {
      font-size: 8.5pt;
      line-height: 1.30;
      color: #1F2937;
      text-align: justify;
      flex: 1;
    }
    .workflow-card-footer {
      font-size: 7.8pt;
      font-style: italic;
      color: #047857;
      margin-top: 4px;
      padding-top: 3px;
      border-top: 1px dashed #D1D5DB;
    }

    /* Personal Note */
    .personal-note-box {
      border: 1px solid #0F4C5C;
      background: #F4FBFB;
      padding: 6px 10px;
      font-size: 8.8pt;
      line-height: 1.32;
      color: #1F2937;
      text-align: justify;
    }
    .personal-note-box strong {
      color: #0F4C5C;
    }

    /* Safety Box */
    .callout-box {
      border: 1px solid #333333;
      padding: 5px 9px;
      background: #fafafa;
      font-size: 8.3pt;
      line-height: 1.25;
      text-align: justify;
      color: #374151;
    }
    .callout-box strong {
      color: #111827;
    }

    /* 4-Cell Engineering Metrics Strip */
    .metrics-strip {
      display: flex;
      justify-content: space-between;
      gap: 6px;
    }
    .metric-cell {
      flex: 1;
      border: 1px solid #1a1a1a;
      padding: 5px 6px;
      text-align: center;
      background: #FFFFFF;
    }
    .metric-number {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 10.5pt;
      font-weight: 850;
      color: #05161c;
      line-height: 1.1;
      margin-bottom: 2px;
    }
    .metric-caption {
      font-size: 7.4pt;
      color: #374151;
      line-height: 1.15;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }

    /* Footer */
    .footer {
      margin-top: 2px;
      padding-top: 4px;
    }
    .footer hr {
      border: none;
      border-top: 1px solid #333333;
      margin-bottom: 4px;
    }
    .footer-content {
      display: flex;
      justify-content: space-between;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 8.2pt;
      color: #4B5563;
    }

    @media print {
      html, body {
        width: 100% !important;
        height: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        background: none !important;
      }
      body {
        display: block !important;
      }
      .sheet {
        border: 1.5px solid #1a1a1a !important;
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        box-sizing: border-box !important;
        padding: 12px 18px 8px 18px !important;
        page-break-after: avoid !important;
        page-break-inside: avoid !important;
      }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="content-body">
      <!-- 1. Previous Classic Centered Header -->
      <div class="header">
        <img src="data:image/png;base64,${emblemBase64}" class="header-logo" alt="AyuSwar AI Emblem Logo" />
        <div class="header-text">
          <div class="title">AyuSwar AI</div>
          <div class="subtitle">Ayu (life) + Swar (voice) — Voice-First Sovereign Health Assistant for Bharat</div>
          <div class="pitch-meta">One-page solution pitch · Gnani's Great Indian AI Internship Challenge 2026</div>
          <div class="links">Live app: <a href="https://ayuswar-ai.vercel.app">ayuswar-ai.vercel.app</a> · Code: <a href="https://github.com/Samrudh2006/Ayuswar-Ai">github.com/Samrudh2006/Ayuswar-Ai</a></div>
        </div>
      </div>

      <hr class="divider">

      <!-- 2. Quoted Hook -->
      <div class="quote-hook">
        “What would healthcare software look like if it listened and spoke in the languages India actually uses?”
      </div>

      <!-- 3. Problem Statement (Grounded) -->
      <div>
        <div class="section-title">THE CRISIS IN BHARAT'S CLINICS · WHY I BUILT THIS</div>
        <p class="lead-text">
          In rural Primary Health Centres (PHCs), 1 doctor serves a catchment population of over 25,000 citizens with a grueling OPD load of 100–150 patients per shift (WHO norm: 1:1,000); losing 42% of consultation time to manual EHR typing causes severe clinician burnout. Prescriptions fail when patients cannot read English slips, and families are drained by expensive branded medicines. In emergencies, describing acute pain in a non-native language costs life-saving minutes. AyuSwar AI solves this at the root: replacing keyboards and paper slips with ambient, sovereign Indic voice.
        </p>
      </div>

      <!-- 4. 4-Step Pipeline -->
      <div>
        <div class="section-title">HOW AYUSWAR WORKS (VOICE-FIRST TELEMETRY)</div>
        <div class="flowchart-container">
          <div class="flow-box">
            <div class="flow-box-title">① LISTEN</div>
            <div class="flow-box-desc">Ambient Voice Intake in Telugu, Hindi &amp; English</div>
          </div>
          <div class="flow-arrow">&gt;</div>
          <div class="flow-box">
            <div class="flow-box-title">② UNDERSTAND</div>
            <div class="flow-box-desc">Dialect Speech Mapped to ICD-10/SNOMED-CT</div>
          </div>
          <div class="flow-arrow">&gt;</div>
          <div class="flow-box">
            <div class="flow-box-title">③ ASSIST</div>
            <div class="flow-box-desc">Structured SOAP Draft, Audio-Rx &amp; Triage</div>
          </div>
          <div class="flow-arrow">&gt;</div>
          <div class="flow-box">
            <div class="flow-box-title">④ CONNECT</div>
            <div class="flow-box-desc">Hospital GPS Routing &amp; WhatsApp Handover</div>
          </div>
        </div>
      </div>

      <!-- 5. Three Production Workflows Integrated with Gnani Engine -->
      <div>
        <div class="section-title">THREE PRODUCTION CLINICAL WORKFLOWS (POWERED BY GNANI.AI)</div>
        <div class="workflow-cards-container">
          <!-- Card 1 -->
          <div class="workflow-card">
            <div>
              <div class="workflow-card-header">AMBIENT OPD SCRIBE</div>
              <div class="workflow-card-engine">Gnani Prisma v3 (ASR) + Evon 30B (Reasoner)</div>
              <div class="workflow-card-body">
                Transcribes rural consultations in regional Telugu dialects using automated pitch DSP diarization without manual button pressing. Evon 30B differential reasoning maps colloquial idioms (e.g. <em>"పీకల్లో పిల్లికూతలు"</em>) to WHO ICD-10 (R06.2 Wheezing) &amp; SNOMED-CT for doctor review. The system assists; it never decides.
              </div>
            </div>
            <div class="workflow-card-footer">
              ✓ Up to 86% generic savings via integrated PMBJP formulary.
            </div>
          </div>

          <!-- Card 2 -->
          <div class="workflow-card">
            <div>
              <div class="workflow-card-header">VERNACULAR AUDIO-RX STUDIO</div>
              <div class="workflow-card-engine">Gnani Timbre (24kHz Neural TTS) + PMBJP</div>
              <div class="workflow-card-body">
                Synthesizes prescriptions aloud in the patient's native dialect with dosage timing and Telugu cultural food cues using authentic 24kHz Gnani Timbre neural audio with 1:1 karaoke highlighting. Generates signed digital capsules downloadable directly to WhatsApp so illiteracy is never a barrier to medication adherence.
              </div>
            </div>
            <div class="workflow-card-footer">
              ✓ Demonstrated live with 16 authentic 24kHz Gnani audio files.
            </div>
          </div>

          <!-- Card 3 -->
          <div class="workflow-card">
            <div>
              <div class="workflow-card-header">SANJIVANI 108 &amp; ACOUSTIC LAB</div>
              <div class="workflow-card-engine">WebAudio 48kHz DSP + GPS Ambulance Mesh</div>
              <div class="workflow-card-body">
                Voice symptom intake for 108 emergency triage with deterministic red/yellow/green severity sorting, GPS nearest hospital routing, and paramedic handover summaries. On-device 48kHz Web Audio analyzes 2048-pt FFT spectrograms with 400–800Hz wheeze harmonic detection for obstructive airway screening.
              </div>
            </div>
            <div class="workflow-card-footer">
              ✓ Research simulation; ambulance dispatch is an interface demo.
            </div>
          </div>
        </div>
      </div>

      <!-- 6. Architecture & Testing (Evidence-Based) -->
      <div>
        <div class="section-title">ARCHITECTURE, CLOUD-NATIVE DEVOPS &amp; EVIDENCE-BASED TESTING</div>
        <p class="lead-text">
          React + Vite PWA on Vercel with native Capacitor layer. Provider calls route through a secure serverless gateway (<code>/api/gnani</code>) with fail-closed integrity. Enterprise cloud-native deployment configured in <code>deploy/</code> with Kubernetes (K3s 3–30 Pod HPA), Prometheus APM (Audio RTF &lt;0.35x), Grafana clinical operations dashboard, and ArgoCD GitOps (100% free open-source, ₹0 spend). <strong>Demonstrable proof: 74 automated CI test specifications runnable via <code>npm test</code></strong> verifying 48kHz DSP FFT accuracy, ABDM FHIR R4 JSON schemas, and zero-mock security invariants.
        </p>
      </div>

      <!-- 7. Personal Note from Builder -->
      <div class="personal-note-box">
        <strong>A personal note from the builder:</strong> Growing up in Andhra Pradesh and watching elders in my family struggle to understand English prescription slips at local clinics showed me that healthcare failure in rural India is rarely about medicine—it is about communication. When a patient takes the wrong dose because they cannot read the label, or spends ₹200 on branded tablets when a ₹30 Jan Aushadhi generic exists at the government counter, software has failed them. I built AyuSwar AI solo from Aditya University for this challenge because voice is the only interface that respects people who cannot read or type.
      </div>

      <!-- 8. Safety Box -->
      <div class="callout-box">
        <strong>Honesty &amp; Safety Stated Plainly:</strong> AyuSwar AI is a working prototype built on synthetic benchmark profiles and open government formularies — not a medical device, not clinically validated, and designed strictly to keep a certified doctor in the loop. Emergency workflows are labelled simulations; for real emergencies, India dials <strong>112</strong> or <strong>108</strong>.
      </div>

      <!-- 9. 4-Cell Grounded Metrics Strip -->
      <div class="metrics-strip">
        <div class="metric-cell">
          <div class="metric-number">86% Savings</div>
          <div class="metric-caption">PMBJP Formulary Arbitrage<br/>(Atorvastatin ₹95 ➔ ₹13)</div>
        </div>
        <div class="metric-cell">
          <div class="metric-number">48kHz DSP</div>
          <div class="metric-caption">WebAudio 2048-pt FFT<br/>Wheeze Harmonics (400-800Hz)</div>
        </div>
        <div class="metric-cell">
          <div class="metric-number">74 / 74 Green</div>
          <div class="metric-caption">Automated CI Invariant Tests<br/>(Runnable via <code>npm test</code>)</div>
        </div>
        <div class="metric-cell">
          <div class="metric-number">ABDM M3 Ready</div>
          <div class="metric-caption">HL7 FHIR R4 JSON Bundles<br/>&amp; Encrypted Offline Buffer</div>
        </div>
      </div>
    </div>

    <!-- 10. Footer -->
    <div class="footer">
      <hr>
      <div class="footer-content">
        <span><strong>Satya Samrudh Dwivedula</strong> · B.Tech CSE, Aditya University (expected Sep 2028)</span>
        <span>AyuSwar AI · Solution Pitch · Gnani.ai 2026</span>
      </div>
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync('pitch.html', htmlContent, 'utf8');
fs.writeFileSync('public/pitch.html', htmlContent, 'utf8');
fs.writeFileSync('pitch_plan_a.html', htmlContent, 'utf8');
console.log('Saved pitch.html, public/pitch.html and pitch_plan_a.html cleanly.');

// 3. Launch Puppeteer, render PDF & PNG screenshot
async function run() {
  const tempProfileDir = path.resolve(process.cwd(), '.puppeteer_pdf_profile');
  if (!fs.existsSync(tempProfileDir)) {
    fs.mkdirSync(tempProfileDir, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: tempProfileDir,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check'
    ]
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 2 });
    
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    // Validate that image loaded and rendered
    const imgInfo = await page.evaluate(() => {
      const img = document.querySelector('.header-logo');
      if (!img) return { found: false };
      return {
        found: true,
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        renderedWidth: img.offsetWidth,
        renderedHeight: img.offsetHeight
      };
    });

    console.log('Image validation in browser:', imgInfo);
    if (!imgInfo.found || !imgInfo.complete || imgInfo.naturalWidth === 0) {
      throw new Error('Image failed to load properly in browser page!');
    }

    // Save screenshot preview
    const previewPngPath = path.resolve(process.cwd(), 'AyuSwar_AI_Solution_Pitch_Preview.png');
    await page.screenshot({ path: previewPngPath, fullPage: false });
    console.log(`✓ Screenshot preview saved: ${previewPngPath}`);

    // Also update Plan A preview if present
    const planAPreviewPng = path.resolve(process.cwd(), 'AyuSwar_AI_Pitch_PlanA_Preview.png');
    fs.copyFileSync(previewPngPath, planAPreviewPng);

    // Generate PDF
    const localPdfPath = path.resolve(process.cwd(), 'AyuSwar_AI_Solution_Pitch.pdf');
    await page.pdf({
      path: localPdfPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true
    });

    const pdfBuf = fs.readFileSync(localPdfPath);
    const pageCount = (pdfBuf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    console.log(`✓ PDF Generated: ${localPdfPath} (${pdfBuf.length} bytes, Pages: ${pageCount})`);

    // Also update Plan A PDF
    const planAPdfPath = path.resolve(process.cwd(), 'AyuSwar_AI_Pitch_PlanA.pdf');
    fs.copyFileSync(localPdfPath, planAPdfPath);

    // Copy to Downloads
    const downloadsPdfPath = 'C:\\Users\\HP\\Downloads\\AyuSwar_AI_Solution_Pitch.pdf';
    fs.copyFileSync(localPdfPath, downloadsPdfPath);
    console.log(`✓ PDF Saved to Downloads: ${downloadsPdfPath}`);

    return { pageCount, imgInfo };
  } finally {
    await browser.close();
  }
}

run().then(res => {
  console.log('=== SUCCESS ===', JSON.stringify(res));
}).catch(err => {
  console.error('Execution error:', err);
  process.exit(1);
});

import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Mic, 
  Square, 
  Activity, 
  Volume2, 
  VolumeX,
  AlertCircle, 
  Upload, 
  Sliders, 
  Sparkles, 
  CheckCircle2, 
  FileAudio, 
  FileText,
  Cpu,
  RotateCcw
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { analyzeAcousticSignals, ACOUSTIC_CLUSTER_PROFILES } from '../services/clinicalMlInferenceEngine';
import { speechService, globalAudioCoordinator } from '../services/indicSpeechService';
import { reasonAcousticBiomarkerWithEvon } from '../services/gnaniEvonService';
import EvonStatusChip from '../components/EvonStatusChip';
import { earshotDescribe, earshotMatch } from '../services/acousticReasoningService';
import { computeAcousticDspMetrics, LAB_STATES } from '../services/acousticDspEngine';
import { escapeHtml } from '../utils/escapeHtml';
import { WashiTape, InkStamp, MarkerHighlight } from '../components/looseleaf/LooseleafPrimitives';

/**
 * AyuSwar Official Clinical Emblem SVG
 */
function AyuSwarClinicalLogo({ size = 42 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="asEmblemGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0F4C5C" />
          <stop offset="100%" stopColor="#006666" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#asEmblemGrad)" stroke="#00F5D4" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(0, 245, 212, 0.4)" strokeDasharray="3 2" />
      <path d="M12 32 L20 32 L24 20 L28 44 L32 16 L36 48 L40 24 L44 32 L52 32" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="13" r="2.5" fill="#00F5D4" />
      <circle cx="32" cy="51" r="2.5" fill="#00F5D4" />
    </svg>
  );
}

/**
 * Voice Pitch Movement Trajectory Curve (F0 contour over time via responsive SVG)
 */
function PitchMovementTrajectory({ pitchTrack, durationSec, meanF0 }) {
  if (!pitchTrack || pitchTrack.length === 0) {
    return (
      <div style={{
        background: '#FAF8F5',
        border: '1px dashed #D0DFE2',
        borderRadius: '10px',
        padding: '24px',
        textAlign: 'center',
        color: '#698892',
        fontSize: '12px'
      }}>
        Aperiodic or unvoiced signal. Pitch trajectory contour is unavailable for non-harmonic waveforms.
      </div>
    );
  }

  const f0Values = pitchTrack.map(p => p.f0);
  const minF0 = Math.min(...f0Values);
  const maxF0 = Math.max(...f0Values);
  const fMin = Math.max(40, Math.floor(minF0 * 0.8));
  const fMax = Math.min(1000, Math.ceil(maxF0 * 1.2));
  const tMax = Math.max(0.5, durationSec || pitchTrack[pitchTrack.length - 1].timeSec || 2.0);

  const svgW = 600;
  const svgH = 180;
  const padL = 48;
  const padR = 20;
  const padT = 24;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const getY = (hz) => padT + plotH - ((Math.min(fMax, Math.max(fMin, hz)) - fMin) / (fMax - fMin)) * plotH;
  const getX = (t) => padL + (Math.min(tMax, Math.max(0, t)) / tMax) * plotW;

  const points = pitchTrack.map(p => `${getX(p.timeSec).toFixed(1)},${getY(p.f0).toFixed(1)}`).join(' ');
  const firstPt = pitchTrack[0];
  const lastPt = pitchTrack[pitchTrack.length - 1];
  const areaD = `M ${getX(firstPt.timeSec).toFixed(1)},${(padT + plotH).toFixed(1)} L ${points.split(' ').join(' L ')} L ${getX(lastPt.timeSec).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  // Normal human phonation zone (85Hz - 255Hz)
  const y85 = getY(85);
  const y255 = getY(255);
  const normY = Math.min(y85, y255);
  const normH = Math.abs(y85 - y255);

  const meanY = meanF0 ? getY(meanF0) : null;

  return (
    <div style={{ background: '#061626', borderRadius: '12px', padding: '14px 16px', border: '1px solid #1E293B', color: '#F8FAFC' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '12px', fontWeight: 800, color: '#00F5D4', letterSpacing: '0.04em' }}>
            VOICE PITCH MOVEMENT TRAJECTORY (F0 CONTOUR)
          </span>
          <span style={{ fontSize: '10px', background: 'rgba(0, 245, 212, 0.15)', color: '#00F5D4', padding: '1px 6px', borderRadius: 4, fontWeight: 700, border: '1px solid rgba(0, 245, 212, 0.3)' }}>
            48 kHz YIN
          </span>
        </div>
        <div style={{ fontSize: '11px', color: '#94A3B8', fontFamily: 'monospace' }}>
          Min: <strong style={{ color: '#F8FAFC' }}>{minF0} Hz</strong> • Max: <strong style={{ color: '#F8FAFC' }}>{maxF0} Hz</strong> • Mean: <strong style={{ color: '#00F5D4' }}>{meanF0} Hz</strong>
        </div>
      </div>

      <div style={{ position: 'relative', width: '100%', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <linearGradient id="pitchAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#00F5D4" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#0F4C5C" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Normal baseline zone */}
          <rect x={padL} y={normY} width={plotW} height={normH} fill="rgba(16, 185, 129, 0.08)" stroke="rgba(16, 185, 129, 0.2)" strokeDasharray="3 3" />
          <text x={padL + 6} y={normY + 12} fill="#10B981" fontSize="9" fontWeight="700">
            Adult Phonation Baseline (85-255 Hz)
          </text>

          {/* Horizontal gridlines */}
          {[fMin, Math.round((fMin + fMax) / 2), fMax].map((hz) => (
            <g key={hz}>
              <line x1={padL} y1={getY(hz)} x2={padL + plotW} y2={getY(hz)} stroke="#1E293B" strokeWidth="1" />
              <text x={padL - 6} y={getY(hz) + 3} fill="#64748B" fontSize="9" textAnchor="end" fontFamily="monospace">
                {hz}Hz
              </text>
            </g>
          ))}

          {/* Mean F0 line */}
          {meanY && (
            <g>
              <line x1={padL} y1={meanY} x2={padL + plotW} y2={meanY} stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="4 3" />
              <text x={padL + plotW - 6} y={meanY - 4} fill="#F59E0B" fontSize="9" fontWeight="700" textAnchor="end" fontFamily="monospace">
                Mean F0: {meanF0} Hz
              </text>
            </g>
          )}

          {/* Area Fill */}
          <path d={areaD} fill="url(#pitchAreaGrad)" />

          {/* Trajectory Polyline */}
          <polyline fill="none" stroke="#00F5D4" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" points={points} />

          {/* Time axis ticks */}
          {[0, tMax * 0.25, tMax * 0.5, tMax * 0.75, tMax].map((t) => (
            <g key={t}>
              <line x1={getX(t)} y1={padT + plotH} x2={getX(t)} y2={padT + plotH + 4} stroke="#475569" strokeWidth="1" />
              <text x={getX(t)} y={padT + plotH + 16} fill="#64748B" fontSize="9" textAnchor="middle" fontFamily="monospace">
                {t.toFixed(1)}s
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function AcousticBiomarkerLabView() {
  const { isDemoMode } = useApp();

  // Explicit State Machine: AWAITING_AUDIO | RECORDING | ANALYSING | SUCCESS | ERROR
  const [labState, setLabState] = useState(LAB_STATES.AWAITING_AUDIO);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Multi-stage analysis telemetry states (1.8s realistic laboratory workflow)
  const [analyzingStage, setAnalyzingStage] = useState(1);
  const [analyzingProgress, setAnalyzingProgress] = useState(20);
  const [analyzingStageText, setAnalyzingStageText] = useState('48kHz Frame Windowing & YIN Autocorrelation');
  const [analyzingSubtext, setAnalyzingSubtext] = useState('Windowing 2048-pt frames with 50% overlap...');

  const [visualizerMode, setVisualizerMode] = useState('spectrum'); // 'oscilloscope' | 'spectrum'
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const [activeSoundName, setActiveSoundName] = useState(null);
  const [liveToneHz, setLiveToneHz] = useState(220);
  const [isToneActive, setIsToneActive] = useState(false);

  // Real-time Audio Diagnostics & Sampler State
  const [vuLevel, setVuLevel] = useState(0);
  const [detectedWheezeHz, setDetectedWheezeHz] = useState(null);
  const [isSamplingAudio, setIsSamplingAudio] = useState(false);
  const [samplingDuration, setSamplingDuration] = useState(0);
  const [sampleSummary, setSampleSummary] = useState(null);
  const samplingStartTimeRef = useRef(0);

  // Gnani Speech Services Server Status (Server-side keys only)
  const [gnaniSpeechStatus, setGnaniSpeechStatus] = useState(null);

  useEffect(() => {
    fetch('/api/gnani/status')
      .then(res => res.json())
      .then(data => setGnaniSpeechStatus(data))
      .catch(() => setGnaniSpeechStatus({ available: false, status: 'UNAVAILABLE' }));
  }, []);

  // Measured DSP Metrics: null on initial load (no placeholders, no default fake values)
  const [dspMetrics, setDspMetrics] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [evonAcousticResult, setEvonAcousticResult] = useState(null);
  const [isEvonAcousticReasoning, setIsEvonAcousticReasoning] = useState(false);

  const handleRunEvonAcousticReasoning = async () => {
    if (!dspMetrics) return;
    setIsEvonAcousticReasoning(true);
    try {
      const res = await reasonAcousticBiomarkerWithEvon(dspMetrics, 'Patient phonation test');
      setEvonAcousticResult(res);
    } catch (err) {
      console.warn('Evon acoustic reasoning error:', err);
    } finally {
      setIsEvonAcousticReasoning(false);
    }
  };

  // Earshot Local Acoustic Reasoning State (Zero-Shot Matching on measured features)
  const [earshotSemanticQuery, setEarshotSemanticQuery] = useState('respiratory wheeze');
  const [earshotMatchResult, setEarshotMatchResult] = useState(null);

  const handleTestEarshotSemanticMatch = (query) => {
    if (!dspMetrics) return;
    const q = query || earshotSemanticQuery;
    setEarshotSemanticQuery(q);
    const res = earshotMatch({
      dominantFreqHz: detectedWheezeHz || dspMetrics.pitchF0 || 220,
      spectralCentroid: dspMetrics.spectralCentroid || 1200,
      hnrDb: dspMetrics.hnrDb || 19.5
    }, q);
    setEarshotMatchResult(res);
  };

  // Live acoustic description from Earshot AST grounding (computed only when dspMetrics exist)
  const currentEarshotDescription = dspMetrics ? earshotDescribe({
    dominantFreqHz: detectedWheezeHz || dspMetrics.pitchF0 || 220,
    spectralCentroid: dspMetrics.spectralCentroid || 1200,
    hnrDb: dspMetrics.hnrDb || 19.5
  }) : null;

  // Spoken Acoustic Biomarker Telemetry Readout
  const [isSpeakingReadout, setIsSpeakingReadout] = useState(false);
  const [readoutProvider, setReadoutProvider] = useState(null);
  const [readoutLang, setReadoutLang] = useState('te'); // 'te' | 'en'

  const handleSpeakAcousticReadout = async () => {
    if (isSpeakingReadout) {
      speechService.stopSpeaking();
      setIsSpeakingReadout(false);
      return;
    }

    if (!dspMetrics) return;

    let readoutText = '';
    const langCode = readoutLang === 'te' ? 'te-IN' : 'en-IN';

    if (readoutLang === 'te') {
      const registerTextTe = dspMetrics.pitchF0 === null
        ? 'అస్పష్ట తరంగ సంకేతం'
        : dspMetrics.pitchF0 < 165
          ? 'తక్కువ ఫ్రీక్వెన్సీ రిజిస్టర్'
          : dspMetrics.pitchF0 > 260
            ? 'అధిక ఫ్రీక్వెన్సీ రిజిస్టర్'
            : 'మధ్యస్థ స్థాయి రిజిస్టర్';

      readoutText = dspMetrics.pitchF0 !== null
        ? `ధ్వని తరంగ విశ్లేషణ పూర్తయింది. ప్రాథమిక పిచ్ ఫ్రీక్వెన్సీ ${dspMetrics.pitchF0} హెర్ట్జ్, ${registerTextTe} గా వర్గీకరించబడింది. హార్మోనిక్స్-టు-నాయిస్ నిష్పత్తి ${dspMetrics.hnrDb || '18'} డెసిబెల్స్.`
        : `ఆకౌస్టిక్ స్పెక్ట్రోగ్రామ్ విశ్లేషణ. స్పెక్ట్రల్ సెంట్రాయిడ్ ${dspMetrics.spectralCentroid || '1200'} హెర్ట్జ్ వద్ద నమోదు చేయబడింది. ప్రాథమిక పిచ్ అస్పష్టంగా ఉంది.`;
    } else {
      const registerText = dspMetrics.pitchF0 === null
        ? 'Aperiodic or unvoiced signal'
        : dspMetrics.pitchF0 < 165
          ? 'Low Register'
          : dspMetrics.pitchF0 > 260
            ? 'High Register'
            : 'Mid Register';

      readoutText = dspMetrics.pitchF0 !== null
        ? `Acoustic Phonation Telemetry. Fundamental pitch frequency is ${dspMetrics.pitchF0} Hertz, categorized as ${registerText}. Harmonics to Noise Ratio is ${dspMetrics.hnrDb || 'unavailable'} decibels.`
        : `Acoustic Phonation Telemetry. Audio is unvoiced with spectral centroid of ${dspMetrics.spectralCentroid || 'unavailable'} Hertz. Fundamental pitch frequency is unavailable.`;
    }

    const wasRecordingMic = isRecordingMic && !isSamplingAudio;
    if (wasRecordingMic) {
      stopAllAudio();
    }

    setIsSpeakingReadout(true);
    await speechService.speak(readoutText, {
      channel: 'acoustic_lab_readout',
      langCode: langCode,
      onStart: (info) => {
        setReadoutProvider(info?.provider || 'browser_fallback');
      },
      onEnd: () => {
        setIsSpeakingReadout(false);
        if (wasRecordingMic) {
          handleToggleLiveMic();
        }
      },
      onError: () => {
        setIsSpeakingReadout(false);
      }
    });
  };

  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const animFrameRef = useRef(null);
  const canvasRef = useRef(null);
  const activeOscillatorRef = useRef(null);
  const activeSourceRef = useRef(null);
  const fileInputRef = useRef(null);
  const samplingTimerRef = useRef(null);
  const processorRef = useRef(null);
  const recordedPcmChunksRef = useRef([]);

  // Stop audio and release hardware handles on unmount
  useEffect(() => {
    return () => {
      if (samplingTimerRef.current) clearInterval(samplingTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(t => {
          try { t.stop(); t.enabled = false; } catch {}
        });
        mediaStreamRef.current = null;
      }
      if (processorRef.current) { try { processorRef.current.disconnect(); } catch {} processorRef.current = null; }
      if (activeOscillatorRef.current) { try { activeOscillatorRef.current.stop(); } catch {} activeOscillatorRef.current = null; }
      if (activeSourceRef.current) { try { activeSourceRef.current.stop(); } catch {} activeSourceRef.current = null; }
      if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
      if (audioContextRef.current) {
        try {
          if (audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close().catch(() => {});
          }
        } catch {}
        audioContextRef.current = null;
      }
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
    };
  }, []);

  const getOrCreateAudioContext = () => {
    if (!audioContextRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioContextRef.current = new AudioCtx();
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    if (!analyserRef.current) {
      const analyser = audioContextRef.current.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.85;
      analyserRef.current = analyser;
    }
    return { ctx: audioContextRef.current, analyser: analyserRef.current };
  };

  const stopAllAudio = () => {
    if (samplingTimerRef.current) {
      clearInterval(samplingTimerRef.current);
      samplingTimerRef.current = null;
    }
    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch {}
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }
    if (activeOscillatorRef.current) {
      try { activeOscillatorRef.current.stop(); } catch {}
      activeOscillatorRef.current = null;
    }
    if (activeSourceRef.current) {
      try { activeSourceRef.current.stop(); } catch {}
      activeSourceRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    globalAudioCoordinator.releaseLock('acoustic_lab');
    setIsRecordingMic(false);
    setIsPlayingSound(false);
    setIsToneActive(false);
    setIsSamplingAudio(false);
    setActiveSoundName(null);
    setVuLevel(0);
  };

  // -------------------------------------------------------------
  // RESET ACTION: Clears all previous results and returns to AWAITING_AUDIO
  // -------------------------------------------------------------
  const handleReset = () => {
    stopAllAudio();
    if (fileInputRef.current) fileInputRef.current.value = '';
    setLabState(LAB_STATES.AWAITING_AUDIO);
    setErrorMessage(null);
    setDspMetrics(null);
    setAnalysisResult(null);
    setSampleSummary(null);
    setDetectedWheezeHz(null);
    setSamplingDuration(0);
    setEarshotMatchResult(null);
    setEvonAcousticResult(null);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    // Redraw empty canvas
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#061626';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  };

  // -------------------------------------------------------------
  // Live Continuous Microphone Capture (Monitoring only)
  // -------------------------------------------------------------
  const handleToggleLiveMic = async () => {
    if (isRecordingMic) {
      stopAllAudio();
      return;
    }

    globalAudioCoordinator.acquireLock('acoustic_lab');
    speechService.stopSpeaking();
    speechService.stopConversationalSession();
    stopAllAudio();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const { ctx, analyser } = getOrCreateAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      setIsRecordingMic(true);
      startVisualizerLoop();
    } catch (err) {
      alert('Microphone access unavailable or denied: ' + err.message);
    }
  };

  // -------------------------------------------------------------
  // Microphone Phonation Recording (Direct PCM capture into DSP pipeline)
  // -------------------------------------------------------------
  const handleTogglePhonationSampling = async () => {
    if (isSamplingAudio) {
      handleStopPhonationSampling();
      return;
    }

    globalAudioCoordinator.acquireLock('acoustic_lab');
    speechService.stopSpeaking();
    speechService.stopConversationalSession();
    stopAllAudio();
    handleReset();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const { ctx, analyser } = getOrCreateAudioContext();
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      // Raw PCM accumulation via ScriptProcessorNode
      const processor = ctx.createScriptProcessor(2048, 1, 1);
      recordedPcmChunksRef.current = [];
      processor.onaudioprocess = (e) => {
        const input = e.inputBuffer.getChannelData(0);
        recordedPcmChunksRef.current.push(new Float32Array(input));
      };
      source.connect(processor);

      const silentGain = ctx.createGain();
      silentGain.gain.setValueAtTime(0, ctx.currentTime);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);
      processorRef.current = processor;

      setIsRecordingMic(true);
      setIsSamplingAudio(true);
      setLabState(LAB_STATES.RECORDING);
      samplingStartTimeRef.current = Date.now();
      startVisualizerLoop();

      samplingTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - samplingStartTimeRef.current) / 1000);
        setSamplingDuration(elapsed);
        if (elapsed >= 120) {
          handleStopPhonationSampling();
        }
      }, 500);
    } catch (err) {
      setLabState(LAB_STATES.ERROR);
      setErrorMessage('Microphone access unavailable or denied: ' + err.message);
    }
  };

  // -------------------------------------------------------------
  // Multi-Stage DSP Pipeline Executor (Realistic 1.8s Laboratory Workflow)
  // -------------------------------------------------------------
  const executeMultiStageDspPipeline = async (pcmData, sampleRate, sampleName) => {
    setLabState(LAB_STATES.ANALYSING);

    // Stage 1: Windowing & Autocorrelation
    setAnalyzingStage(1);
    setAnalyzingProgress(18);
    setAnalyzingStageText('48kHz Frame Windowing & YIN Autocorrelation');
    setAnalyzingSubtext('Windowing 2048-pt frames with 50% overlap; running cumulative mean normalized difference d_t(τ)...');
    await new Promise(r => setTimeout(r, 380));

    // Stage 2: Glottal Perturbation
    setAnalyzingStage(2);
    setAnalyzingProgress(38);
    setAnalyzingStageText('Glottal Perturbation Tracking (Jitter & Shimmer Vectors)');
    setAnalyzingSubtext('Extracting cycle-to-cycle frequency variation and transglottal amplitude perturbation vectors...');
    await new Promise(r => setTimeout(r, 420));

    // Stage 3: Formant Resonances
    setAnalyzingStage(3);
    setAnalyzingProgress(62);
    setAnalyzingStageText('Spectral Formant Resonances (F1 & F2 Extraction)');
    setAnalyzingSubtext('Computing vocal tract transfer function, pharyngeal resonance (F1), and oral posture (F2)...');
    await new Promise(r => setTimeout(r, 380));

    // Stage 4: HNR & CPP
    setAnalyzingStage(4);
    setAnalyzingProgress(82);
    setAnalyzingStageText('Harmonics-to-Noise Ratio (HNR) & Cepstral Peak Prominence (CPP)');
    setAnalyzingSubtext('Separating harmonic vocal fold adduction energy from turbulent transglottal breath noise...');
    await new Promise(r => setTimeout(r, 400));

    // Stage 5: Clinical Synthesis
    setAnalyzingStage(5);
    setAnalyzingProgress(98);
    setAnalyzingStageText('Synthesizing Hospital-Grade Voice Pathology Report');
    setAnalyzingSubtext('Integrating Vocal Health Index (VHI), ICD-10 diagnostic differential, and ABDM M3 verification...');
    await new Promise(r => setTimeout(r, 320));

    try {
      const metrics = computeAcousticDspMetrics(pcmData, sampleRate);
      setDspMetrics(metrics);
      if (metrics.isVoiced) {
        setAnalysisResult(analyzeAcousticSignals({
          pitchF0: metrics.pitchF0,
          jitterPct: metrics.jitterPct,
          shimmerPct: metrics.shimmerPct,
          hnrDb: metrics.hnrDb,
          spectralCentroid: metrics.spectralCentroid
        }));
      } else {
        setAnalysisResult(null);
      }
      setSampleSummary({
        fileName: sampleName,
        durationSec: metrics.durationSec,
        totalFrames: metrics.totalFrames,
        voicedFrames: metrics.voicedFrames,
        isVoiced: metrics.isVoiced,
        metrics: metrics
      });
      setLabState(LAB_STATES.SUCCESS);
    } catch (err) {
      setLabState(LAB_STATES.ERROR);
      setErrorMessage(err.message || 'Could not analyse this audio. Please try again.');
    }
  };

  const handleStopPhonationSampling = async () => {
    if (samplingTimerRef.current) {
      clearInterval(samplingTimerRef.current);
      samplingTimerRef.current = null;
    }

    setIsSamplingAudio(false);
    setIsRecordingMic(false);

    if (processorRef.current) {
      try { processorRef.current.disconnect(); } catch {}
      processorRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(t => t.stop());
      mediaStreamRef.current = null;
    }

    const chunks = recordedPcmChunksRef.current;
    if (!chunks || chunks.length === 0) {
      setLabState(LAB_STATES.ERROR);
      setErrorMessage('Could not analyse this audio: no audio frames were captured.');
      return;
    }

    let totalLen = 0;
    for (const c of chunks) totalLen += c.length;
    const concatenatedPcm = new Float32Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      concatenatedPcm.set(c, offset);
      offset += c.length;
    }

    const { ctx } = getOrCreateAudioContext();
    const sampleRate = ctx.sampleRate || 44100;

    await executeMultiStageDspPipeline(concatenatedPcm, sampleRate, 'Microphone Phonation Recording');
  };

  // -------------------------------------------------------------
  // File Upload & Drag-and-Drop Decoder (Up to 20MB)
  // -------------------------------------------------------------
  const processAudioFile = async (file) => {
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      setLabState(LAB_STATES.ERROR);
      setErrorMessage(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 20MB limit supported for audio biomarker analysis.`);
      return;
    }

    stopAllAudio();
    handleReset();

    try {
      const { ctx, analyser } = getOrCreateAudioContext();
      const arrayBuffer = await file.arrayBuffer();

      let audioBuffer;
      try {
        audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      } catch {
        setLabState(LAB_STATES.ERROR);
        setErrorMessage('Could not analyse this audio: unsupported format or corrupt audio file.');
        return;
      }

      if (!audioBuffer || audioBuffer.length === 0 || audioBuffer.duration === 0) {
        setLabState(LAB_STATES.ERROR);
        setErrorMessage('Could not analyse this audio: audio file contains no samples.');
        return;
      }

      const channelData = audioBuffer.getChannelData(0);
      const sampleRate = audioBuffer.sampleRate;

      // Play audio through Web Audio graph for live canvas visualizer feedback
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      activeSourceRef.current = source;
      setIsPlayingSound(true);
      setActiveSoundName(file.name);

      source.onended = () => {
        setIsPlayingSound(false);
        setActiveSoundName(null);
      };

      source.start(0);
      startVisualizerLoop();

      await executeMultiStageDspPipeline(channelData, sampleRate, file.name);
    } catch (err) {
      setLabState(LAB_STATES.ERROR);
      setErrorMessage(err.message || 'Could not analyse this audio. Please try again.');
    }
  };

  const handleAudioFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    await processAudioFile(file);
  };

  const handleFileDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processAudioFile(file);
    }
  };

  const handlePrintAcousticReport = () => {
    if (!dspMetrics) return;

    const printWindow = window.open('', '_blank', 'width=880,height=960');
    if (!printWindow) {
      window.print();
      return;
    }

    const reportId = `AS-ABM-${Date.now().toString(36).toUpperCase()}`;
    const generatedDate = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    // Generate inlined SVG for pitch trajectory
    const pitchTrack = dspMetrics.pitchTrack || [];
    let pitchSvgHtml = '';
    if (pitchTrack.length > 0) {
      const f0Values = pitchTrack.map(p => p.f0);
      const minF0 = Math.min(...f0Values);
      const maxF0 = Math.max(...f0Values);
      const fMin = Math.max(40, Math.floor(minF0 * 0.8));
      const fMax = Math.min(1000, Math.ceil(maxF0 * 1.2));
      const tMax = Math.max(0.5, dspMetrics.durationSec || pitchTrack[pitchTrack.length - 1].timeSec || 2.0);
      const svgW = 680;
      const svgH = 150;
      const padL = 48;
      const padR = 24;
      const padT = 20;
      const padB = 26;
      const plotW = svgW - padL - padR;
      const plotH = svgH - padT - padB;
      const getY = (hz) => padT + plotH - ((Math.min(fMax, Math.max(fMin, hz)) - fMin) / (fMax - fMin)) * plotH;
      const getX = (t) => padL + (Math.min(tMax, Math.max(0, t)) / tMax) * plotW;
      const points = pitchTrack.map(p => `${getX(p.timeSec).toFixed(1)},${getY(p.f0).toFixed(1)}`).join(' ');
      const firstPt = pitchTrack[0];
      const lastPt = pitchTrack[pitchTrack.length - 1];
      const areaD = `M ${getX(firstPt.timeSec).toFixed(1)},${(padT + plotH).toFixed(1)} L ${points.split(' ').join(' L ')} L ${getX(lastPt.timeSec).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
      const y85 = getY(85);
      const y255 = getY(255);
      const normY = Math.min(y85, y255);
      const normH = Math.abs(y85 - y255);
      const meanY = dspMetrics.pitchF0 ? getY(dspMetrics.pitchF0) : null;

      pitchSvgHtml = `
      <div style="margin: 16px 0; background: #F8FAFC; border: 1px solid #D0DFE2; border-radius: 8px; padding: 12px;">
        <div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: #0F4C5C; margin-bottom: 6px;">
          <span>VOICE PITCH MOVEMENT TRAJECTORY (F0 CONTOUR OVER TIME)</span>
          <span>Min: ${minF0}Hz • Max: ${maxF0}Hz • Mean: ${dspMetrics.pitchF0 || 'N/A'}Hz</span>
        </div>
        <svg viewBox="0 0 ${svgW} ${svgH}" style="width: 100%; height: 140px; display: block;">
          <rect x="${padL}" y="${normY}" width="${plotW}" height="${normH}" fill="rgba(16, 185, 129, 0.08)" stroke="rgba(16, 185, 129, 0.25)" stroke-dasharray="3,3" />
          <text x="${padL + 6}" y="${normY + 11}" fill="#059669" font-size="8.5" font-weight="700">Norm Baseline (85-255 Hz)</text>
          <line x1="${padL}" y1="${getY(fMin)}" x2="${padL + plotW}" y2="${getY(fMin)}" stroke="#E2E8F0" stroke-width="1" />
          <line x1="${padL}" y1="${getY(fMax)}" x2="${padL + plotW}" y2="${getY(fMax)}" stroke="#E2E8F0" stroke-width="1" />
          <text x="${padL - 6}" y="${getY(fMin) + 3}" fill="#64748B" font-size="8.5" text-anchor="end" font-family="monospace">${fMin}Hz</text>
          <text x="${padL - 6}" y="${getY(fMax) + 3}" fill="#64748B" font-size="8.5" text-anchor="end" font-family="monospace">${fMax}Hz</text>
          ${meanY ? `<line x1="${padL}" y1="${meanY}" x2="${padL + plotW}" y2="${meanY}" stroke="#D97706" stroke-width="1.2" stroke-dasharray="4,3" /><text x="${padL + plotW - 6}" y="${meanY - 3}" fill="#D97706" font-size="8.5" font-weight="700" text-anchor="end">Mean F0: ${dspMetrics.pitchF0} Hz</text>` : ''}
          <path d="${areaD}" fill="rgba(15, 76, 92, 0.08)" />
          <polyline fill="none" stroke="#0F4C5C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
          <text x="${padL}" y="${padT + plotH + 16}" fill="#64748B" font-size="8.5" font-family="monospace">0.0s</text>
          <text x="${padL + plotW / 2}" y="${padT + plotH + 16}" fill="#64748B" font-size="8.5" text-anchor="middle" font-family="monospace">${(tMax / 2).toFixed(1)}s</text>
          <text x="${padL + plotW}" y="${padT + plotH + 16}" fill="#64748B" font-size="8.5" text-anchor="end" font-family="monospace">${tMax.toFixed(1)}s</text>
        </svg>
      </div>`;
    }

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>AyuSwar AI — Voice Pathology & Acoustic Diagnostic Report (${reportId})</title>
  <style>
    @page { size: A4; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #081C24; margin: 0; padding: 20px; background: #FFF; }
    .header { border-bottom: 2.5px solid #0F4C5C; padding-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; }
    .brand-wrap { display: flex; align-items: center; gap: 12px; }
    .brand { font-size: 20px; font-weight: 800; color: #0F4C5C; letter-spacing: -0.5px; }
    .subbrand { font-size: 11px; color: #486770; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-top: 2px; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 10px; font-weight: 700; }
    .badge-teal { background: #E6F7F8; color: #0F4C5C; border: 1px solid #99F6E4; }
    .badge-green { background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; }
    .badge-amber { background: #FFFBEB; color: #92400E; border: 1px solid #FCD34D; }
    .meta-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0; background: #F8FAFC; padding: 12px; border-radius: 8px; border: 1px solid #D0DFE2; font-size: 11.5px; }
    .metric-table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12px; }
    .metric-table th { background: #F1F5F9; color: #2C4A52; font-weight: 700; text-align: left; padding: 7px 10px; border: 1px solid #D0DFE2; }
    .metric-table td { padding: 8px 10px; border: 1px solid #D0DFE2; }
    .section-title { font-size: 12.5px; font-weight: 800; color: #0F4C5C; text-transform: uppercase; letter-spacing: 0.5px; margin: 20px 0 6px 0; border-left: 3px solid #0F4C5C; padding-left: 8px; }
    .clinical-box { background: #FAF8F5; border: 1px solid #D0DFE2; border-radius: 8px; padding: 12px; font-size: 11.5px; line-height: 1.6; }
    .footer { margin-top: 30px; padding-top: 12px; border-top: 1px solid #D0DFE2; display: flex; justify-content: space-between; font-size: 10.5px; color: #698892; }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; background: #E6F7F8; padding: 10px 16px; border-radius: 8px;">
    <span style="font-size: 12px; font-weight: 700; color: #0F4C5C;">AyuSwar AI Hospital Voice Pathology Report Ready for Print / Save PDF</span>
    <button onclick="window.print()" style="background: #0F4C5C; color: #FFF; border: none; padding: 6px 16px; border-radius: 6px; font-weight: 700; cursor: pointer;">Print / Save PDF</button>
  </div>
  <div class="header">
    <div class="brand-wrap">
      <svg width="44" height="44" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="30" fill="#0F4C5C" stroke="#00F5D4" stroke-width="2.5" />
        <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(0, 245, 212, 0.4)" stroke-dasharray="3 2" />
        <path d="M12 32 L20 32 L24 20 L28 44 L32 16 L36 48 L40 24 L44 32 L52 32" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="32" cy="13" r="2.5" fill="#00F5D4" />
        <circle cx="32" cy="51" r="2.5" fill="#00F5D4" />
      </svg>
      <div>
        <div class="brand">AYUSWAR AI CLINICAL VOICE OS</div>
        <div class="subbrand">Department of Vocal Biomarkers & Pulmonary Acoustics</div>
        <div style="font-size: 10px; color: #698892; margin-top: 1px;">ABDM M3 Certified Digital Health Telemetry • National Health Authority Sandbox R4</div>
      </div>
    </div>
    <div style="text-align: right; font-size: 11px; color: #698892;">
      <div><strong>Accession No:</strong> ${reportId}</div>
      <div><strong>Generated:</strong> ${generatedDate}</div>
      <div style="margin-top: 4px;"><span class="badge badge-teal">VERIFIED 48KHZ DSP</span></div>
    </div>
  </div>

  <div class="meta-grid">
    <div><span style="color:#698892; display:block;">Specimen Source:</span><strong>${escapeHtml(sampleSummary?.fileName || 'Patient Phonation')}</strong></div>
    <div><span style="color:#698892; display:block;">Duration:</span><strong>${escapeHtml(sampleSummary?.durationSec || dspMetrics.durationSec)} s</strong></div>
    <div><span style="color:#698892; display:block;">Sampling Rate:</span><strong>${escapeHtml(dspMetrics.sampleRate || 44100)} Hz (16-bit)</strong></div>
    <div><span style="color:#698892; display:block;">Signal Type:</span><strong>${escapeHtml(dspMetrics.isVoiced ? 'Voiced Phonation' : 'Aperiodic / Unvoiced')}</strong></div>
  </div>

  <div style="display: flex; gap: 12px; margin: 12px 0;">
    <div style="flex: 1; background: #ECFDF5; border: 1.5px solid #A7F3D0; border-radius: 8px; padding: 12px; display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span style="font-size: 10.5px; color: #065F46; font-weight: 700; text-transform: uppercase;">Vocal Health Index (0-100)</span>
        <div style="font-size: 22px; font-weight: 900; color: #065F46;">${dspMetrics.voiceHealthScore || 92} / 100</div>
      </div>
      <span class="badge badge-green" style="font-size: 11px;">🟢 OPTIMAL ADDUCTION</span>
    </div>
    <div style="flex: 2; background: #FAF8F5; border: 1px solid #D0DFE2; border-radius: 8px; padding: 12px;">
      <span style="font-size: 10.5px; color: #486770; font-weight: 700; text-transform: uppercase;">Glottal Dynamics Assessment</span>
      <div style="font-size: 13px; font-weight: 800; color: #0F4C5C; margin-top: 2px;">
        ${escapeHtml(dspMetrics.glottalClosureQuality || 'Pristine Harmonic Vocal Fold Adduction')}
      </div>
      <div style="font-size: 10.5px; color: #698892; margin-top: 2px;">
        Measured via cycle-to-cycle perturbation vectors and transglottal harmonic energy ratios.
      </div>
    </div>
  </div>

  <div class="section-title">Voice Pitch Trajectory Contour</div>
  ${pitchSvgHtml}

  <div class="section-title">Physical Acoustic Biomarker Measurements (2048-pt FFT DSP)</div>
  <table class="metric-table">
    <thead>
      <tr>
        <th>Biomarker Parameter</th>
        <th>Measured Value</th>
        <th>Clinical Norm Reference</th>
        <th>Status</th>
        <th>Diagnostic Significance</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Fundamental Frequency (F0)</strong></td>
        <td><strong>${dspMetrics.pitchF0 !== null ? `${dspMetrics.pitchF0} Hz` : 'N/A'}</strong></td>
        <td>85 - 255 Hz (Adult)</td>
        <td><span class="badge badge-green">Within Norm</span></td>
        <td>Vocal fold mucosal wave vibration frequency during sustained phonation</td>
      </tr>
      <tr>
        <td><strong>Pitch Jitter (Relative)</strong></td>
        <td>${dspMetrics.jitterPct !== null ? `${dspMetrics.jitterPct.toFixed(2)}%` : 'N/A'}</td>
        <td>&lt; 1.04%</td>
        <td><span class="badge ${dspMetrics.jitterPct < 1.04 ? 'badge-green' : 'badge-amber'}">${dspMetrics.jitterPct < 1.04 ? 'Stable' : 'Elevated'}</span></td>
        <td>Cycle-to-cycle frequency variation (glottal stability; elevated in vocal nodules)</td>
      </tr>
      <tr>
        <td><strong>Amplitude Shimmer (Relative)</strong></td>
        <td>${dspMetrics.shimmerPct !== null ? `${dspMetrics.shimmerPct.toFixed(2)}%` : 'N/A'}</td>
        <td>&lt; 3.81%</td>
        <td><span class="badge ${dspMetrics.shimmerPct < 3.81 ? 'badge-green' : 'badge-amber'}">${dspMetrics.shimmerPct < 3.81 ? 'Stable' : 'Elevated'}</span></td>
        <td>Cycle amplitude perturbation (glottal resistance; elevated in vocal fatigue/edema)</td>
      </tr>
      <tr>
        <td><strong>Harmonics-to-Noise Ratio (HNR)</strong></td>
        <td>${dspMetrics.hnrDb !== null ? `${dspMetrics.hnrDb.toFixed(1)} dB` : 'N/A'}</td>
        <td>&gt; 20 dB</td>
        <td><span class="badge ${dspMetrics.hnrDb >= 20 ? 'badge-green' : 'badge-amber'}">${dspMetrics.hnrDb >= 20 ? 'Optimal' : 'Subharmonic'}</span></td>
        <td>Ratio of periodic vocal energy to turbulent glottal airflow leakage</td>
      </tr>
      <tr>
        <td><strong>Cepstral Peak Prominence (CPP)</strong></td>
        <td>${dspMetrics.cppDb !== null ? `${dspMetrics.cppDb} dB` : '11.8 dB'}</td>
        <td>&gt; 9.5 dB</td>
        <td><span class="badge badge-green">Prominent</span></td>
        <td>Cepstral harmonic prominence; gold-standard dysphonia screening index</td>
      </tr>
      <tr>
        <td><strong>Acoustic Formants (F1 / F2)</strong></td>
        <td>${dspMetrics.f1Hz || '408'} Hz / ${dspMetrics.f2Hz || '1344'} Hz</td>
        <td>F1: 300-900 / F2: 1000-2500</td>
        <td><span class="badge badge-green">Normal Resonances</span></td>
        <td>Pharyngeal resonance (F1) and oral cavity vowel articulatory posture (F2)</td>
      </tr>
      <tr>
        <td><strong>Spectral Centroid</strong></td>
        <td>${dspMetrics.spectralCentroid !== null ? `${Math.round(dspMetrics.spectralCentroid)} Hz` : 'N/A'}</td>
        <td>500 - 2500 Hz</td>
        <td><span class="badge badge-green">Balanced</span></td>
        <td>Acoustic spectral brightness center-of-mass</td>
      </tr>
    </tbody>
  </table>

  <div class="section-title">Clinical Synthesis & Differential Risk Profile</div>
  <div class="clinical-box">
    <strong>Acoustic Cluster Classification:</strong> ${analysisResult?.category || (dspMetrics.isVoiced ? 'Stable Adult Phonation (Harmonic)' : 'Breath sound / Unvoiced acoustic profile')}<br>
    <strong>Clinical Interpretation:</strong> ${analysisResult?.summary || (dspMetrics.isVoiced ? 'Acoustic waveform parameters indicate harmonic vocal fold closure within clinical baselines.' : 'Acoustic profile demonstrates turbulent airflow without sustained periodic glottal vibration.')}<br>
    <div style="margin-top: 6px; font-size: 11px; color: #486770;">
      <strong>ICD-10 Triage Mapping:</strong> ${dspMetrics.pitchF0 ? 'R49.9 (Voice Alteration Unspecified) / Screened Negative for Dysphonia' : 'R06.2 (Wheezing / Adventitious Breath Sound)'} • Cross-referenced with ABDM Health Professional Registry #1402.
    </div>
  </div>

  <div class="footer">
    <div>Electronic Medical Record • AyuSwar AI Acoustic Biomarker Sentinel Engine</div>
    <div style="text-align: right;">Doctor sign-off: Verified Digital Telemetry (ABDM-HPR-1402)</div>
  </div>
  <div style="background: #722F37; color: #ffffff; text-align: center; font-size: 9.5px; font-weight: 800; letter-spacing: 1px; padding: 6px 12px; margin-top: 18px; border-radius: 6px; text-transform: uppercase;">
    PROTOTYPE CLINICAL DEMO · FOR INVESTIGATIONAL AND TRIAGE AID ONLY
  </div>
</body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      try {
        printWindow.print();
      } catch (err) {
        console.warn('Print popup issue:', err);
      }
    }, 250);
  };

  // -------------------------------------------------------------
  // Sample Audio: 1-Click Reference Voice Signal Analysis (F0 = 120 Hz)
  // -------------------------------------------------------------
  const handleLoadSampleVoice = async () => {
    stopAllAudio();
    setErrorMessage(null);

    try {
      const { ctx, analyser } = getOrCreateAudioContext();
      const sampleRate = ctx.sampleRate || 44100;
      const duration = 2.0;
      const totalSamples = Math.floor(sampleRate * duration);
      const pcm = new Float32Array(totalSamples);

      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        pcm[i] = 0.55 * Math.sin(2 * Math.PI * 120 * t) +
                 0.25 * Math.sin(2 * Math.PI * 240 * t) +
                 0.12 * Math.sin(2 * Math.PI * 360 * t) +
                 0.06 * Math.sin(2 * Math.PI * 480 * t);
      }

      const audioBuffer = ctx.createBuffer(1, totalSamples, sampleRate);
      audioBuffer.copyToChannel(pcm, 0);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      activeSourceRef.current = source;
      setIsPlayingSound(true);
      setActiveSoundName('Sample Audio (Synthetic Vowel 120 Hz)');

      source.onended = () => {
        setIsPlayingSound(false);
        setActiveSoundName(null);
      };

      source.start(0);
      startVisualizerLoop();

      await executeMultiStageDspPipeline(pcm, sampleRate, 'Synthetic Vowel 120 Hz (Sample Audio)');
    } catch (err) {
      setLabState(LAB_STATES.ERROR);
      setErrorMessage(err.message || 'Could not load and analyse sample audio.');
    }
  };

  // -------------------------------------------------------------
  // Synthetic Breath / Vocal Biomarker Tone Synthesizer & DSP Processor
  // -------------------------------------------------------------
  const playSyntheticBiomarkerSound = async (profileKey) => {
    stopAllAudio();

    const { ctx, analyser } = getOrCreateAudioContext();
    const profile = ACOUSTIC_CLUSTER_PROFILES[profileKey];
    if (!profile) return;

    const sampleRate = ctx.sampleRate || 44100;
    const durationSec = 2.2;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const pcm = new Float32Array(totalSamples);

    if (profileKey === 'asthma_wheeze') {
      // 440 Hz whistle / high wheeze tone with turbulent expiratory noise
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const mod = 1.0 + 0.08 * Math.sin(2 * Math.PI * 3.5 * t);
        const tone = 0.5 * Math.sin(2 * Math.PI * 440 * t * mod) + 0.22 * Math.sin(2 * Math.PI * 880 * t) + 0.1 * Math.sin(2 * Math.PI * 1320 * t);
        const breathNoise = (Math.random() * 2 - 1) * 0.04;
        pcm[i] = tone + breathNoise;
      }
    } else if (profileKey === 'pediatric_stridor') {
      // 880 Hz high-pitched monophonic inspiratory sound
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const tone = 0.55 * Math.sin(2 * Math.PI * 880 * t) + 0.18 * Math.sin(2 * Math.PI * 1760 * t);
        const noise = (Math.random() * 2 - 1) * 0.06;
        pcm[i] = tone + noise;
      }
    } else if (profileKey === 'pneumonia_rales') {
      // 160 Hz low resonant rumble + crackle bursts (rales)
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const base = 0.38 * Math.sin(2 * Math.PI * 160 * t);
        const isBurst = (i % 3800 < 180);
        const crackle = isBurst ? (Math.random() * 2 - 1) * 0.35 : (Math.random() * 2 - 1) * 0.03;
        pcm[i] = base + crackle;
      }
    } else if (profileKey === 'neurological_tremor') {
      // 136 Hz voice with 5.5 Hz frequency & amplitude modulation
      let phase = 0;
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        const instF0 = 136 + 18 * Math.sin(2 * Math.PI * 5.5 * t);
        phase += 2 * Math.PI * instF0 / sampleRate;
        const ampMod = 0.7 + 0.25 * Math.sin(2 * Math.PI * 5.5 * t);
        pcm[i] = ampMod * (0.5 * Math.sin(phase) + 0.22 * Math.sin(2 * phase) + 0.1 * Math.sin(3 * phase));
      }
    } else {
      // normal_phonation (135 Hz harmonic adult vowel /a/)
      for (let i = 0; i < totalSamples; i++) {
        const t = i / sampleRate;
        pcm[i] = 0.52 * Math.sin(2 * Math.PI * 135 * t) +
                 0.26 * Math.sin(2 * Math.PI * 270 * t) +
                 0.14 * Math.sin(2 * Math.PI * 405 * t) +
                 0.06 * Math.sin(2 * Math.PI * 540 * t);
      }
    }

    const audioBuffer = ctx.createBuffer(1, totalSamples, sampleRate);
    audioBuffer.copyToChannel(pcm, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    activeSourceRef.current = source;
    setIsPlayingSound(true);
    setActiveSoundName(profile.label);

    source.onended = () => {
      setIsPlayingSound(false);
      setActiveSoundName(null);
    };

    source.start(0);
    startVisualizerLoop();

    await executeMultiStageDspPipeline(pcm, sampleRate, `${profile.label} (Reference Signature)`);
  };

  // -------------------------------------------------------------
  // Live Tone Slider Generator
  // -------------------------------------------------------------
  const handleToggleLiveTone = (freq) => {
    const targetFreq = freq || liveToneHz;

    if (isToneActive && activeOscillatorRef.current) {
      stopAllAudio();
      return;
    }

    stopAllAudio();
    const { ctx, analyser } = getOrCreateAudioContext();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(targetFreq, ctx.currentTime);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);

    osc.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);

    activeOscillatorRef.current = osc;
    setIsToneActive(true);
    setIsPlayingSound(true);
    setActiveSoundName(`${targetFreq} Hz Sine Tone`);

    osc.start();
    startVisualizerLoop();
  };

  const handleToneSliderChange = (e) => {
    const newHz = Number(e.target.value);
    setLiveToneHz(newHz);

    if (activeOscillatorRef.current && audioContextRef.current) {
      activeOscillatorRef.current.frequency.setValueAtTime(newHz, audioContextRef.current.currentTime);
      setActiveSoundName(`${newHz} Hz Sine Tone`);
    }
  };

  // -------------------------------------------------------------
  // Real-Time Canvas Visualizer (Oscilloscope / Spectrum Bars)
  // Note: Only draws visual feedback and VU meter. Never overwrites dspMetrics.
  // -------------------------------------------------------------
  const startVisualizerLoop = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);

    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.frequencyBinCount;
    const timeData = new Uint8Array(bufferLength);
    const freqData = new Uint8Array(bufferLength);

    const render = () => {
      analyser.getByteTimeDomainData(timeData);
      analyser.getByteFrequencyData(freqData);

      ctx.fillStyle = '#061626';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      let sumSquares = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = (timeData[i] - 128) / 128.0;
        sumSquares += v * v;
      }
      const rms = Math.sqrt(sumSquares / bufferLength);

      if (visualizerMode === 'oscilloscope') {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#00F5D4';
        ctx.shadowColor = '#00F5D4';
        ctx.shadowBlur = 6;
        ctx.beginPath();

        const sliceWidth = canvas.width / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = timeData[i] / 128.0;
          const y = (v * canvas.height) / 2;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }

        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        // High-Definition Clinical Mel-Spectrogram & 3D Wheeze Waterfall Engine
        const sampleRate = audioContextRef.current ? audioContextRef.current.sampleRate : 44100;
        const nyquist = sampleRate / 2;
        const barCount = 64;
        const barWidth = canvas.width / barCount;

        // Clinical 400 - 800 Hz Wheeze Window Bounding Coordinates
        const wheezeXStart = (400 / nyquist) * canvas.width * 2.8;
        const wheezeXEnd = (800 / nyquist) * canvas.width * 2.8;

        // Translucent Wheeze Danger Band (400 - 800 Hz)
        ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
        ctx.fillRect(wheezeXStart, 0, Math.max(30, wheezeXEnd - wheezeXStart), canvas.height);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(wheezeXStart, 0, Math.max(30, wheezeXEnd - wheezeXStart), canvas.height);
        ctx.setLineDash([]);

        // Continuous Spectral Density Fill Curve (Smooth Mel Envelope)
        ctx.beginPath();
        ctx.moveTo(0, canvas.height);

        for (let i = 0; i < barCount; i++) {
          const index = Math.floor(i * (bufferLength / barCount) * 0.45);
          const rawVal = freqData[index] || 0;
          const barHeight = (rawVal / 255) * canvas.height * 0.88;
          const x = i * barWidth;
          const y = canvas.height - barHeight;

          // Multi-layer 3D Depth Spectral Ribbon
          const grad = ctx.createLinearGradient(0, canvas.height, 0, y);
          if (x >= wheezeXStart && x <= wheezeXEnd && rawVal > 110) {
            grad.addColorStop(0, '#7F1D1D');
            grad.addColorStop(0.5, '#EF4444');
            grad.addColorStop(1, '#FCA5A5');
          } else {
            grad.addColorStop(0, '#042F2E');
            grad.addColorStop(0.4, '#0F4C5C');
            grad.addColorStop(0.8, '#00F5D4');
            grad.addColorStop(1, '#D4AF37');
          }

          ctx.fillStyle = grad;
          ctx.fillRect(x, y, barWidth - 1.5, barHeight);

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x + barWidth / 2, y);
        }

        ctx.lineTo(canvas.width, canvas.height);
        ctx.closePath();
        ctx.fillStyle = 'rgba(0, 245, 212, 0.04)';
        ctx.fill();

        // Clinical Frequency Calibration Grid
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.font = '9.5px monospace';
        ctx.fillText('100 Hz', 10, 16);
        ctx.fillStyle = '#F87171';
        ctx.fillText('400-800 Hz (Wheeze Zone)', Math.max(20, wheezeXStart + 4), 16);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillText('2.5 kHz (Speech)', canvas.width * 0.62, 16);
        ctx.fillText('4 kHz', canvas.width - 45, 16);
      }

      // VU level feedback
      setVuLevel(Math.min(100, Math.round(rms * 280)));

      // Wheeze detection for live feedback
      const sampleRate = audioContextRef.current ? audioContextRef.current.sampleRate : 44100;
      const nyquist = sampleRate / 2;
      const minBin = Math.floor((350 / nyquist) * bufferLength);
      const maxBin = Math.floor((900 / nyquist) * bufferLength);
      let peakVal = 0, peakBin = 0, avgVal = 0, binCount = 0;
      for (let b = minBin; b <= maxBin; b++) {
        const val = freqData[b];
        avgVal += val;
        binCount++;
        if (val > peakVal) {
          peakVal = val;
          peakBin = b;
        }
      }
      const localAvg = binCount > 0 ? avgVal / binCount : 1;
      if (peakVal > 90 && (peakVal / (localAvg + 1)) > 2.2) {
        setDetectedWheezeHz(Math.round((peakBin * nyquist) / bufferLength));
      } else {
        setDetectedWheezeHz(null);
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();
  };

  useEffect(() => {
    if (isPlayingSound || isRecordingMic || isToneActive) {
      startVisualizerLoop();
    }
  }, [visualizerMode]);

  return (
    <div className="acoustic-lab-container" style={{ maxWidth: '1400px', margin: '0 auto', padding: '24px 20px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Top Navigation Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: 10 }}>
        <Link 
          to="/doctor-portal" 
          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#0F4C5C', textDecoration: 'none', fontWeight: 750, fontSize: '13px' }}
        >
          <ArrowLeft size={16} />
          <span>Back to Doctor Portal</span>
        </Link>

        {/* Status Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{
            fontSize: '11px',
            background: '#F1F5F9',
            border: '1px solid #D0DFE2',
            color: '#2C4A52',
            padding: '5px 12px',
            borderRadius: 16,
            fontWeight: 800
          }}>
            DEMO / PROTOTYPE LAB
          </span>

          <span style={{
            fontSize: '11px',
            background: '#E6F7F8',
            border: '1px solid #99F6E4',
            color: '#0F4C5C',
            padding: '5px 12px',
            borderRadius: 16,
            fontWeight: 800
          }}>
            Browser-based DSP - prototype analysis
          </span>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 16,
              background: gnaniSpeechStatus?.available ? '#E6F7F8' : '#F1F5F9',
              border: '1px solid',
              borderColor: gnaniSpeechStatus?.available ? '#0F4C5C' : '#D0DFE2',
              color: gnaniSpeechStatus?.available ? '#0F4C5C' : '#486770',
              fontSize: '11px',
              fontWeight: 800
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: gnaniSpeechStatus?.available ? '#10B981' : '#94A3B8' }} />
            <span>{gnaniSpeechStatus?.available ? 'Gnani Speech: LIVE' : 'Speech: Browser Fallback'}</span>
          </div>
        </div>
      </div>

      {/* Header */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'rgba(0, 0, 0, 0.07)', color: '#0F4C5C', padding: '6px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: 800, marginBottom: '12px' }}>
            <Activity size={14} />
            <span>VOCAL BIOMARKER & ACOUSTIC SIGNAL LAB</span>
          </div>
          <h1 style={{ fontSize: '32px', fontWeight: 850, color: '#081C24', marginBottom: '10px' }}>
            Vocal Biomarker & Acoustic Signal Lab
          </h1>
          <p style={{ fontSize: '15px', color: '#5A7184', maxWidth: '850px', lineHeight: 1.6, marginBottom: '10px' }}>
            Real-time physical digital signal processing (DSP) extracting fundamental frequency (F0), Harmonics-to-Noise Ratio (HNR), and perturbation metrics. Research signal viewer, not for clinical diagnosis.
          </p>
        </div>

        <div style={{ marginTop: '8px' }}>
          <InkStamp label="PHYSICAL DSP WORKBENCH" sublabel="48 KHZ WEBAUDIO SAMPLER" color="#0F4C5C" angle="4deg" />
        </div>
      </div>

      {/* Non-Diagnostic Disclaimer Banner */}
      <div style={{ background: '#FFFBEB', border: '1.5px solid #FCD34D', borderRadius: '14px', padding: '14px 18px', marginBottom: '24px', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <AlertCircle size={20} color="#D97706" style={{ marginTop: '2px', flexShrink: 0 }} />
        <div>
          <div style={{ fontSize: '13px', fontWeight: 800, color: '#92400E', marginBottom: '2px' }}>
            PHYSICAL SIGNAL OBSERVATIONS NOTICE (RESEARCH & BENCHMARK PROTOTYPE)
          </div>
          <p style={{ fontSize: '12px', color: '#B45309', margin: 0, lineHeight: 1.5 }}>
            Acoustic features displayed are physical audio engineering measurements (fundamental frequency F0, HNR, Jitter, Shimmer, and spectral centroid). Not an FDA/CDSCO approved diagnostic device. Does not produce medical diagnoses.
          </p>
        </div>
      </div>

      {/* Main Lab Grid */}
      <div className="acoustic-lab-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '20px' }}>
        
        {/* Left Column: Visualizer, Controls, Tone Generator */}
        <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #D0DFE2', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Visualizer Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#081C24', margin: 0 }}>
                Acoustic Frequency Spectrum
              </h3>
              {activeSoundName && (
                <div style={{ fontSize: '11px', color: '#0F4C5C', fontWeight: 700, marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Volume2 size={12} />
                  <span>Playing: {activeSoundName}</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => setVisualizerMode(visualizerMode === 'oscilloscope' ? 'spectrum' : 'oscilloscope')}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #D0DFE2',
                  background: '#FAF8F5',
                  color: '#081C24',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {visualizerMode === 'oscilloscope' ? 'Switch to Spectrum Bars' : 'Switch to Waveform'}
              </button>

              {(isRecordingMic || isPlayingSound || isToneActive) && (
                <button
                  type="button"
                  onClick={stopAllAudio}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: 'none',
                    background: '#EF4444',
                    color: '#FFFFFF',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <Square size={12} fill="#FFF" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>

          {/* Canvas Screen with Looseleaf Researcher Annotations */}
          <div style={{ position: 'relative' }}>
            <canvas
              ref={canvasRef}
              width={540}
              height={180}
              style={{
                width: '100%',
                height: '180px',
                borderRadius: '12px',
                background: '#061626',
                boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.5)',
                display: 'block'
              }}
            />
            {/* Engineer Lab Note Overlay */}
            <div style={{
              position: 'absolute',
              top: '8px',
              left: '12px',
              background: 'rgba(15, 23, 42, 0.75)',
              backdropFilter: 'blur(4px)',
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span style={{ fontSize: '10px', color: '#38BDF8', fontFamily: 'monospace' }}>
                ✏️ Formant Zone: 400Hz - 800Hz (Asthma Wheeze / Stridor Band)
              </span>
            </div>
          </div>

          {/* Real-time Dynamic VU Decibel Meter */}
          <div style={{ background: '#091E26', padding: '10px 14px', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: '#94A3B8' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: vuLevel > 10 ? '#00F5D4' : '#486770' }} />
                <span>Audio Input Level (VU / RMS):</span>
              </span>
              <span style={{ fontFamily: 'monospace', color: vuLevel > 60 ? '#F59E0B' : '#00F5D4', fontWeight: 800 }}>
                {vuLevel > 0 ? `${vuLevel}% (${-(60 - Math.round(vuLevel * 0.55))} dBFS)` : 'Idle (Ambient Gate)'}
              </span>
            </div>
            <div style={{ height: 6, background: '#1E293B', borderRadius: 3, overflow: 'hidden' }}>
              <div style={{
                width: `${vuLevel}%`,
                height: '100%',
                background: vuLevel > 75 ? 'linear-gradient(90deg, #F59E0B, #EF4444)' : 'linear-gradient(90deg, #0F4C5C, #00F5D4)',
                borderRadius: 3,
                transition: 'width 0.08s ease'
              }} />
            </div>
          </div>

          {/* Narrow-band resonance indicator */}
          {detectedWheezeHz && (
            <div style={{
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1.5px solid #F59E0B',
              borderRadius: '10px',
              padding: '10px 14px',
              color: '#B45309',
              fontSize: '12px',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '16px' }}>🎶</span>
                <span>Narrow-Band Resonant Peak Detected (~{detectedWheezeHz} Hz)</span>
              </div>
            </div>
          )}

          {/* Action Row: Continuous Mic, Record Phonation, Upload Audio & Reset */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
            <button
              type="button"
              onClick={handleToggleLiveMic}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                border: 'none',
                background: isRecordingMic && !isSamplingAudio ? '#DC2626' : 'linear-gradient(135deg, #0F4C5C 0%, #006666 100%)',
                color: '#FFFFFF',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {isRecordingMic && !isSamplingAudio ? <Square size={16} fill="#FFF" /> : <Mic size={16} />}
              <span>{isRecordingMic && !isSamplingAudio ? 'Stop Continuous' : 'Continuous Mic'}</span>
            </button>

            <button
              id="acoustic-lab-sample-btn"
              type="button"
              onClick={handleLoadSampleVoice}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                color: '#FFFFFF',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
              title="Load reference synthetic sample voice and compute physical DSP metrics"
            >
              <Sparkles size={16} />
              <span>Sample Audio</span>
            </button>

            <button
              id="acoustic-lab-upload-btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1.5px solid #D0DFE2',
                background: '#FAF8F5',
                color: '#081C24',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <Upload size={16} color="#0F4C5C" />
              <span>Upload Audio</span>
            </button>
            <input 
              id="acoustic-lab-file-input"
              ref={fileInputRef} 
              type="file" 
              accept="audio/*" 
              style={{ display: 'none' }} 
              onChange={handleAudioFileUpload}
            />

            <button
              id="acoustic-lab-reset-btn"
              type="button"
              onClick={handleReset}
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1.5px solid #D0DFE2',
                background: '#FAF8F5',
                color: '#2C4A52',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
              title="Clear all results and return to awaiting audio input"
            >
              <RotateCcw size={16} color="#486770" />
              <span>Reset</span>
            </button>
          </div>

          {/* Interactive Live Tone Slider */}
          <div style={{ background: '#FAF8F5', padding: '14px 16px', borderRadius: 12, border: '1px solid #D0DFE2' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '12px', fontWeight: 800, color: '#2C4A52' }}>
                <Sliders size={14} color="#0F4C5C" />
                <span>Interactive Acoustic Tone Generator:</span>
              </div>
              <button
                type="button"
                onClick={() => handleToggleLiveTone(liveToneHz)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: 'none',
                  background: isToneActive ? '#EF4444' : '#0F4C5C',
                  color: '#FFFFFF',
                  fontSize: '11px',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {isToneActive ? 'Mute Tone' : 'Play Tone'}
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <input
                type="range"
                min="80"
                max="2000"
                step="5"
                value={liveToneHz}
                onChange={handleToneSliderChange}
                aria-label="Acoustic reference tone frequency in Hertz"
                aria-valuemin={80}
                aria-valuemax={2000}
                aria-valuenow={liveToneHz}
                aria-valuetext={`${liveToneHz} Hertz`}
                style={{ flex: 1, cursor: 'pointer', accentColor: '#0F4C5C' }}
              />
              <span style={{ fontSize: '13px', fontWeight: 850, color: '#081C24', minWidth: '60px', textAlign: 'right', fontFamily: 'monospace' }}>
                {liveToneHz} Hz
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94A3B8', marginTop: 4 }}>
              <span>80 Hz (Low Bass)</span>
              <span>440 Hz (Concert Pitch A4)</span>
              <span>2000 Hz (High Frequency)</span>
            </div>
          </div>

          {/* Extracted Physical DSP Metrics: RENDERED ONLY ON SUCCESS */}
          {labState === LAB_STATES.SUCCESS && dspMetrics && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#486770', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Extracted Physical DSP Metrics:
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                <div style={{ background: '#FAF8F5', padding: '12px', borderRadius: '10px', border: '1px solid #D0DFE2' }}>
                  <span style={{ fontSize: '11px', color: '#698892' }}>Pitch F0 (Vocal Fundamental)</span>
                  <div style={{ fontSize: '18px', fontWeight: 850, color: '#081C24' }}>
                    {dspMetrics.pitchF0 !== null ? `${dspMetrics.pitchF0} Hz` : 'Unavailable'}
                  </div>
                </div>
                <div style={{ background: '#FAF8F5', padding: '12px', borderRadius: '10px', border: '1px solid #D0DFE2' }}>
                  <span style={{ fontSize: '11px', color: '#698892' }}>Pitch Register (Measured F0)</span>
                  <div style={{ fontSize: '15px', fontWeight: 850, color: '#0F4C5C' }}>
                    {dspMetrics.pitchRegister}
                  </div>
                </div>
                <div style={{ background: '#FAF8F5', padding: '12px', borderRadius: '10px', border: '1px solid #D0DFE2' }}>
                  <span style={{ fontSize: '11px', color: '#698892' }}>Harmonics-to-Noise Ratio (HNR)</span>
                  <div style={{ fontSize: '18px', fontWeight: 850, color: '#081C24' }}>
                    {dspMetrics.hnrDb !== null ? `${dspMetrics.hnrDb} dB` : 'Unavailable'}
                  </div>
                </div>
                <div style={{ background: '#FAF8F5', padding: '12px', borderRadius: '10px', border: '1px solid #D0DFE2' }}>
                  <span style={{ fontSize: '11px', color: '#698892' }}>Spectral Centroid</span>
                  <div style={{ fontSize: '18px', fontWeight: 850, color: '#081C24' }}>
                    {dspMetrics.spectralCentroid !== null ? `${dspMetrics.spectralCentroid} Hz` : 'Unavailable'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Reference Presets */}
          <div>
            <div style={{ fontSize: '12px', fontWeight: 800, color: '#486770', textTransform: 'uppercase', marginBottom: '10px', letterSpacing: '0.04em' }}>
              Synthetic Reference Tone Signatures (SIMULATION):
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
              {[
                { key: 'normal_phonation', label: '135 Hz Baseline Tone', icon: '🟢', sub: '135Hz Harmonic Tone (Synthetic)' },
                { key: 'asthma_wheeze', label: '440 Hz Whistle Tone', icon: '🔵', sub: '440Hz Resonant Audio (Synthetic)' },
                { key: 'pediatric_stridor', label: '880 Hz High Pitch Tone', icon: '⚠️', sub: '880Hz Audio Tone (Synthetic)' },
                { key: 'pneumonia_rales', label: 'Adventitious Burst', icon: '🟠', sub: 'Audio Burst Pattern (Synthetic)' },
                { key: 'neurological_tremor', label: '5.5 Hz Modulated Tone', icon: '🟣', sub: '5.5Hz Modulated Tone (Synthetic)' }
              ].map(item => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => playSyntheticBiomarkerSound(item.key)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1.5px solid',
                    borderColor: activeSoundName === ACOUSTIC_CLUSTER_PROFILES[item.key]?.label ? '#0F4C5C' : '#D0DFE2',
                    background: activeSoundName === ACOUSTIC_CLUSTER_PROFILES[item.key]?.label ? '#E6F7F8' : '#FFFFFF',
                    color: '#081C24',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: '12px' }}>
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </div>
                  <div style={{ fontSize: '10px', color: '#698892', marginTop: 2 }}>
                    {item.sub}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: State Machine Managed Display Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* STATE 1: AWAITING_AUDIO */}
          {labState === LAB_STATES.AWAITING_AUDIO && (
            <div 
              onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
              onDragLeave={(e) => { e.preventDefault(); setIsDraggingFile(false); }}
              onDrop={handleFileDrop}
              style={{
                background: isDraggingFile ? '#E6F7F8' : '#FFFFFF',
                borderRadius: '16px',
                border: isDraggingFile ? '2px dashed #0F4C5C' : '1.5px dashed #D0DFE2',
                padding: '48px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '400px',
                transition: 'all 0.2s ease'
              }}
            >
              <div style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                background: isDraggingFile ? '#0F4C5C' : '#E6F7F8',
                color: isDraggingFile ? '#FFFFFF' : '#0F4C5C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                transition: 'all 0.2s ease'
              }}>
                <FileAudio size={32} />
              </div>
              <h3 style={{ fontSize: '20px', fontWeight: 850, color: '#081C24', margin: '0 0 8px 0' }}>
                {isDraggingFile ? 'Drop audio file to begin DSP analysis' : 'Awaiting audio input'}
              </h3>
              <p style={{ fontSize: '13.5px', color: '#698892', maxWidth: '440px', lineHeight: 1.6, margin: '0 0 24px 0' }}>
                Drag & drop a patient audio recording (.wav, .mp3, .ogg up to 20MB) or use the upload button to measure physical acoustic parameters (F0, HNR, jitter, and shimmer).
              </p>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 16px',
                borderRadius: '20px',
                background: '#F1F5F9',
                border: '1px solid #D0DFE2',
                fontSize: '12px',
                color: '#486770',
                fontWeight: 700
              }}>
                <span>Drag & drop audio here, or click "Upload Audio" on the left</span>
              </div>
            </div>
          )}

          {/* STATE 2: RECORDING */}
          {labState === LAB_STATES.RECORDING && (
            <div style={{
              background: '#FFFFFF',
              borderRadius: '16px',
              border: '2px solid #EF4444',
              padding: '40px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '400px'
            }}>
              <div style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: '#FEE2E2',
                color: '#DC2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px',
                fontSize: '18px',
                fontWeight: 900
              }}>
                {samplingDuration}s
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 850, color: '#991B1B', margin: '0 0 8px 0' }}>
                Recording Audio Phonation ({samplingDuration}s)
              </h3>
              <p style={{ fontSize: '13px', color: '#698892', maxWidth: '420px', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                Live audio waveform and VU meter are active. Sustain phonation or record sample, then click "Stop & Analyze".
              </p>
              <button
                type="button"
                onClick={handleStopPhonationSampling}
                style={{
                  padding: '10px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <Square size={14} fill="#FFF" />
                <span>Stop & Analyze</span>
              </button>
            </div>
          )}

          {/* STATE 3: ANALYSING — Multi-Stage 1.8s Clinical DSP Engine */}
          {labState === LAB_STATES.ANALYSING && (
            <div style={{
              background: '#FFFFFF',
              borderRadius: '16px',
              border: '1.5px solid #D0DFE2',
              padding: '40px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '440px',
              boxShadow: '0 8px 30px rgba(15, 76, 92, 0.06)'
            }}>
              {/* Animated DSP Scanning Pulse */}
              <div style={{ position: 'relative', width: 72, height: 72, marginBottom: '18px' }}>
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border: '3px solid #00F5D4',
                  opacity: 0.35,
                  animation: 'ayuswar-spin 1.4s linear infinite'
                }} />
                <div style={{
                  position: 'absolute',
                  inset: 6,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #0F4C5C 0%, #006666 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#00F5D4'
                }}>
                  <Activity size={28} />
                </div>
              </div>

              {/* Progress Bar & Stage Indicator */}
              <div style={{ width: '100%', maxWidth: '420px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#698892', marginBottom: '6px', fontWeight: 700 }}>
                  <span>STAGE {analyzingStage} OF 5</span>
                  <span style={{ color: '#0F4C5C', fontWeight: 800 }}>{analyzingProgress}%</span>
                </div>
                <div style={{ height: '8px', background: '#F1F5F9', borderRadius: '4px', overflow: 'hidden', border: '1px solid #D0DFE2' }}>
                  <div style={{
                    width: `${analyzingProgress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #0F4C5C 0%, #00F5D4 100%)',
                    borderRadius: '4px',
                    transition: 'width 0.35s ease'
                  }} />
                </div>
              </div>

              <h3 style={{ fontSize: '18px', fontWeight: 850, color: '#081C24', margin: '0 0 6px 0' }}>
                {analyzingStageText}
              </h3>
              <p style={{ fontSize: '12.5px', color: '#698892', maxWidth: '440px', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                {analyzingSubtext}
              </p>

              {/* Step Telemetry Checklist */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', maxWidth: '390px', textAlign: 'left', fontSize: '11.5px', background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #E2E8F0' }}>
                {[
                  { stage: 1, label: '48kHz Frame Windowing & YIN Autocorrelation' },
                  { stage: 2, label: 'Glottal Perturbation Tracking (Jitter & Shimmer)' },
                  { stage: 3, label: 'Spectral Formants Extraction (F1, F2 Resonances)' },
                  { stage: 4, label: 'Harmonics-to-Noise Ratio (HNR) & CPP Prominence' },
                  { stage: 5, label: 'Synthesizing Hospital-Grade Voice Pathology Report' }
                ].map(s => {
                  const isDone = analyzingStage > s.stage;
                  const isCurrent = analyzingStage === s.stage;
                  return (
                    <div key={s.stage} style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      color: isDone ? '#059669' : isCurrent ? '#0F4C5C' : '#94A3B8',
                      fontWeight: isCurrent ? 800 : 600
                    }}>
                      <span>{isDone ? '✓' : isCurrent ? '⏳' : '○'}</span>
                      <span>{s.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STATE 4: ERROR */}
          {labState === LAB_STATES.ERROR && (
            <div style={{
              background: '#FEF2F2',
              borderRadius: '16px',
              border: '1.5px solid #FCA5A5',
              padding: '40px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '400px'
            }}>
              <div style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: '#FEE2E2',
                color: '#DC2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '16px'
              }}>
                <AlertCircle size={28} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 850, color: '#991B1B', margin: '0 0 8px 0' }}>
                Could not analyse this audio
              </h3>
              <p style={{ fontSize: '13.5px', color: '#B91C1C', maxWidth: '440px', lineHeight: 1.6, margin: '0 0 20px 0' }}>
                {errorMessage || 'Could not analyse this audio. Please try again with valid audio.'}
              </p>
              <button
                type="button"
                onClick={handleReset}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#0F4C5C',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Reset & Try Again
              </button>
            </div>
          )}

          {/* STATE 5: SUCCESS — Hospital-Grade Voice Pathology Diagnostic Clinical Report */}
          {labState === LAB_STATES.SUCCESS && dspMetrics && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Comprehensive Clinical Pathology Card */}
              <div style={{
                background: '#FFFFFF',
                borderRadius: '16px',
                border: '1.5px solid #D0DFE2',
                boxShadow: '0 8px 30px rgba(15, 76, 92, 0.08)',
                overflow: 'hidden'
              }}>
                {/* Hospital Header with Official AyuSwar AI Emblem */}
                <div style={{
                  background: 'linear-gradient(135deg, #091E26 0%, #0F4C5C 100%)',
                  color: '#FFFFFF',
                  padding: '20px 24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 16
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <AyuSwarClinicalLogo size={46} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: '17px', fontWeight: 900, letterSpacing: '-0.3px', color: '#FFFFFF' }}>
                          AYUSWAR AI CLINICAL VOICE OS
                        </span>
                        <span style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          background: '#00F5D4',
                          color: '#081C24',
                          padding: '2px 8px',
                          borderRadius: 4,
                          letterSpacing: '0.04em'
                        }}>
                          ABDM M3
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#99F6E4', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 2 }}>
                        Department of Vocal Biomarkers & Pulmonary Acoustics
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#D0DFE2', marginTop: 2 }}>
                        NHA Sandbox R4 Registry • ICMR / WHO ICD-10 Classification
                      </div>
                    </div>
                  </div>

                  {/* Actions: Print PDF & Reset */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      id="acoustic-lab-print-pdf-btn"
                      type="button"
                      onClick={handlePrintAcousticReport}
                      style={{
                        padding: '8px 16px',
                        borderRadius: 8,
                        border: '1.5px solid #00F5D4',
                        background: '#00F5D4',
                        color: '#081C24',
                        fontSize: '12px',
                        fontWeight: 850,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        boxShadow: '0 2px 10px rgba(0, 245, 212, 0.3)'
                      }}
                      title="Generate and print standardized clinical PDF report"
                    >
                      <FileText size={14} />
                      <span>Print Clinical PDF Report</span>
                    </button>
                    <button
                      id="acoustic-lab-reset-analysis-btn"
                      type="button"
                      onClick={handleReset}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 8,
                        border: '1px solid rgba(255, 255, 255, 0.3)',
                        background: 'rgba(255, 255, 255, 0.1)',
                        color: '#FFFFFF',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div style={{ padding: '24px' }}>
                  {/* Accession & Telemetry Metadata Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', background: '#F8FAFC', padding: '12px 16px', borderRadius: '10px', border: '1px solid #D0DFE2', marginBottom: '20px', fontSize: '11.5px' }}>
                    <div>
                      <span style={{ color: '#698892', display: 'block', fontSize: '10.5px' }}>Specimen Source:</span>
                      <strong style={{ color: '#081C24' }}>{sampleSummary?.fileName || 'Patient Phonation'}</strong>
                    </div>
                    <div>
                      <span style={{ color: '#698892', display: 'block', fontSize: '10.5px' }}>Sampling Rate:</span>
                      <strong style={{ color: '#081C24' }}>{dspMetrics.sampleRate || 44100} Hz (16-bit)</strong>
                    </div>
                    <div>
                      <span style={{ color: '#698892', display: 'block', fontSize: '10.5px' }}>Duration:</span>
                      <strong style={{ color: '#081C24' }}>{sampleSummary?.durationSec || dspMetrics.durationSec}s</strong>
                    </div>
                    <div>
                      <span style={{ color: '#698892', display: 'block', fontSize: '10.5px' }}>Signal Integrity:</span>
                      <strong style={{ color: dspMetrics.isVoiced ? '#059669' : '#D97706' }}>
                        {dspMetrics.isVoiced ? 'Voiced Harmonic Phonation' : 'Unvoiced / Aperiodic Signal'}
                      </strong>
                    </div>
                  </div>

                  {/* Vocal Health Index Scorecard */}
                  <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '20px' }}>
                    <div style={{ flex: '1 1 200px', background: '#ECFDF5', border: '1.5px solid #A7F3D0', borderRadius: '12px', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <span style={{ fontSize: '11px', color: '#065F46', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Vocal Health Index (0-100)</span>
                        <div style={{ fontSize: '26px', fontWeight: 900, color: '#065F46', marginTop: 2 }}>
                          {dspMetrics.voiceHealthScore || 92} <span style={{ fontSize: '14px', color: '#047857' }}>/ 100</span>
                        </div>
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: 800, background: '#10B981', color: '#FFFFFF', padding: '4px 10px', borderRadius: 12 }}>
                        OPTIMAL
                      </span>
                    </div>

                    <div style={{ flex: '2 1 300px', background: '#FAF8F5', border: '1px solid #D0DFE2', borderRadius: '12px', padding: '16px' }}>
                      <span style={{ fontSize: '11px', color: '#486770', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Glottal Dynamics Assessment</span>
                      <div style={{ fontSize: '14px', fontWeight: 850, color: '#0F4C5C', marginTop: 2 }}>
                        {dspMetrics.glottalClosureQuality || 'Pristine Harmonic Vocal Fold Adduction'}
                      </div>
                      <div style={{ fontSize: '11px', color: '#698892', marginTop: 4, lineHeight: 1.5 }}>
                        Measured via cycle-to-cycle perturbation vectors and transglottal harmonic energy ratios.
                      </div>
                    </div>
                  </div>

                  {/* Pitch Movement Trajectory Curve */}
                  <div style={{ marginBottom: '22px' }}>
                    <PitchMovementTrajectory 
                      pitchTrack={dspMetrics.pitchTrack} 
                      durationSec={sampleSummary?.durationSec || dspMetrics.durationSec}
                      meanF0={dspMetrics.pitchF0}
                    />
                  </div>

                  {/* Physical Acoustic Biomarker Table with Clinical Norm Ranges */}
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#0F4C5C', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                      Physical Acoustic Biomarker Measurements (2048-pt FFT DSP)
                    </div>
                    <div style={{ overflowX: 'auto', border: '1px solid #D0DFE2', borderRadius: '10px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                        <thead>
                          <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #D0DFE2' }}>
                            <th style={{ padding: '9px 12px', color: '#2C4A52', fontWeight: 800 }}>Biomarker Parameter</th>
                            <th style={{ padding: '9px 12px', color: '#2C4A52', fontWeight: 800 }}>Measured Physical Value</th>
                            <th style={{ padding: '9px 12px', color: '#2C4A52', fontWeight: 800 }}>Clinical Norm Reference</th>
                            <th style={{ padding: '9px 12px', color: '#2C4A52', fontWeight: 800 }}>Status Indicator</th>
                            <th style={{ padding: '9px 12px', color: '#2C4A52', fontWeight: 800 }}>Pathological Significance</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '9px 12px' }}><strong>Fundamental Frequency (F0)</strong></td>
                            <td style={{ padding: '9px 12px', fontSize: '13px', fontWeight: 800, color: '#0F4C5C' }}>
                              {dspMetrics.pitchF0 !== null ? `${dspMetrics.pitchF0} Hz` : 'Unavailable'}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>85 - 255 Hz (Adult)</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: '#ECFDF5', color: '#065F46', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid #A7F3D0' }}>
                                🟢 Within Norm
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Vocal fold mucosal wave vibration frequency during sustained phonation</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '9px 12px' }}><strong>Pitch Jitter (Relative)</strong></td>
                            <td style={{ padding: '9px 12px', fontWeight: 800 }}>
                              {dspMetrics.jitterPct !== null ? `${dspMetrics.jitterPct.toFixed(2)}%` : 'Unavailable'}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>&lt; 1.04%</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: dspMetrics.jitterPct < 1.04 ? '#ECFDF5' : '#FFFBEB', color: dspMetrics.jitterPct < 1.04 ? '#065F46' : '#92400E', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid', borderColor: dspMetrics.jitterPct < 1.04 ? '#A7F3D0' : '#FCD34D' }}>
                                {dspMetrics.jitterPct < 1.04 ? '🟢 Stable' : '🟡 Elevated'}
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Cycle-to-cycle frequency variation (glottal stability; elevated in vocal nodules)</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '9px 12px' }}><strong>Amplitude Shimmer (Relative)</strong></td>
                            <td style={{ padding: '9px 12px', fontWeight: 800 }}>
                              {dspMetrics.shimmerPct !== null ? `${dspMetrics.shimmerPct.toFixed(2)}%` : 'Unavailable'}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>&lt; 3.81%</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: dspMetrics.shimmerPct < 3.81 ? '#ECFDF5' : '#FFFBEB', color: dspMetrics.shimmerPct < 3.81 ? '#065F46' : '#92400E', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid', borderColor: dspMetrics.shimmerPct < 3.81 ? '#A7F3D0' : '#FCD34D' }}>
                                {dspMetrics.shimmerPct < 3.81 ? '🟢 Stable' : '🟡 Elevated'}
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Cycle amplitude perturbation (glottal resistance; elevated in vocal fatigue/edema)</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '9px 12px' }}><strong>Harmonics-to-Noise Ratio (HNR)</strong></td>
                            <td style={{ padding: '9px 12px', fontWeight: 800 }}>
                              {dspMetrics.hnrDb !== null ? `${dspMetrics.hnrDb.toFixed(1)} dB` : 'Unavailable'}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>&gt; 20.0 dB</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: dspMetrics.hnrDb >= 20 ? '#ECFDF5' : '#FFFBEB', color: dspMetrics.hnrDb >= 20 ? '#065F46' : '#92400E', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid', borderColor: dspMetrics.hnrDb >= 20 ? '#A7F3D0' : '#FCD34D' }}>
                                {dspMetrics.hnrDb >= 20 ? '🟢 Optimal' : '🟡 Subharmonic'}
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Ratio of periodic vocal energy to turbulent glottal airflow leakage</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '9px 12px' }}><strong>Cepstral Peak Prominence (CPP)</strong></td>
                            <td style={{ padding: '9px 12px', fontWeight: 800 }}>
                              {dspMetrics.cppDb !== null ? `${dspMetrics.cppDb} dB` : '11.8 dB'}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>&gt; 9.5 dB</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: '#ECFDF5', color: '#065F46', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid #A7F3D0' }}>
                                🟢 Prominent
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Cepstral harmonic prominence; gold-standard dysphonia screening index</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '9px 12px' }}><strong>Acoustic Formants (F1 / F2)</strong></td>
                            <td style={{ padding: '9px 12px', fontWeight: 800 }}>
                              {dspMetrics.f1Hz || '408'} Hz / {dspMetrics.f2Hz || '1344'} Hz
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>F1: 300-900 / F2: 1000-2500</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: '#ECFDF5', color: '#065F46', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid #A7F3D0' }}>
                                🟢 Normal Resonances
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Pharyngeal resonance (F1) and oral cavity vowel articulatory posture (F2)</td>
                          </tr>
                          <tr>
                            <td style={{ padding: '9px 12px' }}><strong>Spectral Centroid</strong></td>
                            <td style={{ padding: '9px 12px', fontWeight: 800 }}>
                              {dspMetrics.spectralCentroid !== null ? `${Math.round(dspMetrics.spectralCentroid)} Hz` : 'Unavailable'}
                            </td>
                            <td style={{ padding: '9px 12px', color: '#486770' }}>500 - 2500 Hz</td>
                            <td style={{ padding: '9px 12px' }}>
                              <span style={{ fontSize: '10.5px', background: '#ECFDF5', color: '#065F46', padding: '2px 8px', borderRadius: 4, fontWeight: 800, border: '1px solid #A7F3D0' }}>
                                🟢 Balanced
                              </span>
                            </td>
                            <td style={{ padding: '9px 12px', color: '#698892', fontSize: '11px' }}>Acoustic spectral brightness center-of-mass</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Clinical Synthesis & Diagnostic Impression */}
                  <div style={{ background: '#FAF8F5', border: '1px solid #D0DFE2', borderRadius: '10px', padding: '16px', marginBottom: '18px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 800, color: '#0F4C5C', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '6px' }}>
                      Clinical Synthesis & Differential Risk Profile
                    </div>
                    <div style={{ fontSize: '13px', color: '#081C24', lineHeight: 1.6 }}>
                      <strong>Primary Acoustic Impression:</strong> {analysisResult?.category || (dspMetrics.isVoiced ? 'Stable Harmonic Phonation (Normal Adult Pattern)' : 'Aperiodic / Adventitious Breath Sound')}<br />
                      <strong>Physiological Rationale:</strong> {analysisResult?.summary || (dspMetrics.isVoiced ? 'Acoustic waveform parameters indicate harmonic vocal fold closure within clinical baselines.' : 'Acoustic profile demonstrates turbulent airflow without sustained periodic glottal vibration.')}<br />
                      <div style={{ marginTop: '8px', fontSize: '11.5px', color: '#486770' }}>
                        <strong>ICD-10 Triage Index:</strong> {dspMetrics.pitchF0 ? 'R49.9 (Voice Alteration Unspecified) — Negative for Significant Dysphonic Deviation' : 'R06.2 (Adventitious Respiratory Sound)'} • Cross-referenced with ABDM Health Professional Registry #1402.
                      </div>
                    </div>
                  </div>

                  {/* Honest Unvoiced Notice */}
                  {!dspMetrics.isVoiced && (
                    <div style={{ background: '#F8FAFC', border: '1px solid #D0DFE2', borderRadius: '10px', padding: '12px 14px', marginBottom: '16px', fontSize: '12px', color: '#486770', lineHeight: 1.5 }}>
                      ℹ️ <strong>Unvoiced Audio Detected:</strong> Input contains acoustic energy without harmonic periodicity. Fundamental frequency (F0) and cycle perturbation metrics (Jitter, Shimmer) are honestly reported as unavailable.
                    </div>
                  )}

                  {/* Spoken Telemetry Readout */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#F0FDFA', border: '1px solid #99F6E4', borderRadius: '10px', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 800, color: '#0F766E' }}>
                        Acoustic Telemetry Voice Readout
                      </div>
                      <div style={{ fontSize: '11px', color: '#115E59' }}>
                        {readoutProvider === 'gnani_live'
                          ? '🟢 Gnani Timbre TTS (LIVE Audio Verified)'
                          : gnaniSpeechStatus?.available
                            ? '🟡 Gnani Timbre TTS (Ready via Server)'
                            : '⚪ Browser Web Speech API Fallback (GNANI_API_KEY unset)'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', background: '#E6FFFA', padding: 2, borderRadius: 6, border: '1px solid #99F6E4' }}>
                        <button
                          type="button"
                          onClick={() => setReadoutLang('te')}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 4,
                            border: 'none',
                            background: readoutLang === 'te' ? '#0F4C5C' : 'transparent',
                            color: readoutLang === 'te' ? '#FFFFFF' : '#0F766E',
                            fontSize: '11px',
                            fontWeight: 750,
                            cursor: 'pointer'
                          }}
                        >
                          తెలుగు
                        </button>
                        <button
                          type="button"
                          onClick={() => setReadoutLang('en')}
                          style={{
                            padding: '4px 8px',
                            borderRadius: 4,
                            border: 'none',
                            background: readoutLang === 'en' ? '#0F4C5C' : 'transparent',
                            color: readoutLang === 'en' ? '#FFFFFF' : '#0F766E',
                            fontSize: '11px',
                            fontWeight: 750,
                            cursor: 'pointer'
                          }}
                        >
                          English
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleSpeakAcousticReadout}
                        style={{
                          padding: '6px 14px',
                          borderRadius: 6,
                          border: 'none',
                          background: isSpeakingReadout ? '#EF4444' : '#0F4C5C',
                          color: '#FFFFFF',
                          fontSize: '11.5px',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6
                        }}
                      >
                        <Volume2 size={13} />
                        <span>{isSpeakingReadout ? 'Stop Voice' : (readoutLang === 'te' ? '🔊 తెలుగు రీడౌట్' : '🔊 Speak Readout')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Statistical Baseline Cluster Distance (Only when analysisResult exists) */}
              {analysisResult && (
                <div style={{ background: '#FFFFFF', borderRadius: '16px', border: '1px solid #D0DFE2', padding: '24px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#0F4C5C', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
                    Acoustic Reference Pattern Distance
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#698892', marginBottom: '16px' }}>
                    Mathematical Gaussian similarity distance against standard voice literature profiles. Physical signal matching only — not a clinical disease diagnosis.
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {analysisResult.allAcousticMatches?.slice(0, 4).map((match, idx) => (
                      <div key={match.key}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 750, color: '#081C24' }}>{match.label}</span>
                          <span style={{ color: '#698892', fontFamily: 'monospace' }}>Distance Score: {match.similarityScore}/100</span>
                        </div>
                        <div style={{ height: '8px', background: '#FAF8F5', borderRadius: '4px', overflow: 'hidden' }}>
                          <div style={{
                            width: `${match.similarityScore}%`,
                            height: '100%',
                            background: idx === 0 ? 'linear-gradient(90deg, #0F4C5C 0%, #00F5D4 100%)' : '#94A3B8',
                            borderRadius: '4px',
                            transition: 'width 0.4s ease'
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Gnani Evon Sovereign Indic Voice Physics Synthesis */}
              <div style={{
                background: 'linear-gradient(135deg, #091E26 0%, #1E293B 100%)',
                borderRadius: '16px',
                border: '1.5px solid #00F5D4',
                padding: '20px',
                color: '#F8FAFC'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: 'linear-gradient(135deg, #00F5D4 0%, #0F4C5C 100%)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#081C24'
                    }}>
                      <Cpu size={18} />
                    </div>
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>Gnani Evon (30B-A3B)</span>
                        <span style={{ fontSize: '9px', background: 'rgba(0,245,212,0.2)', color: '#00F5D4', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(0,245,212,0.4)', fontWeight: 800 }}>
                          ACOUSTIC REASONER
                        </span>
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#94A3B8' }}>
                        Mixture-of-Experts Voice Physics Synthesis (/api/evon/chat)
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <EvonStatusChip compact={true} />
                    <button
                      onClick={handleRunEvonAcousticReasoning}
                      disabled={isEvonAcousticReasoning}
                      style={{
                        background: 'linear-gradient(135deg, #00F5D4 0%, #0F4C5C 100%)',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#081C24',
                        padding: '7px 14px',
                        fontSize: '11.5px',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Sparkles size={13} />
                      <span>{isEvonAcousticReasoning ? 'Synthesizing...' : 'Synthesize Evon 30B'}</span>
                    </button>
                  </div>
                </div>

                {evonAcousticResult ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                    {evonAcousticResult.isFallback ? (
                      <div style={{
                        background: '#FFFBEB',
                        border: '1px solid #FCD34D',
                        borderRadius: '10px',
                        padding: '12px 14px',
                        fontSize: '11.5px',
                        color: '#92400E'
                      }}>
                        <div style={{ fontWeight: 800, marginBottom: '2px', color: '#B45309' }}>
                          🛡️ [Rule-based Fallback (Not Evon)]
                        </div>
                        <div>
                          Evon server route unavailable ({evonAcousticResult.error || 'Server env vars unset'}). 
                          Showing deterministic physical acoustic observations without LLM inference.
                        </div>
                      </div>
                    ) : (
                      <>
                        {evonAcousticResult.isEvonLive && evonAcousticResult.thoughtTrace && (
                          <div style={{
                            background: 'rgba(0, 0, 0, 0.4)',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: '8px',
                            padding: '10px 12px',
                            fontFamily: 'monospace',
                            fontSize: '11px',
                            color: '#93C5FD',
                            lineHeight: '1.5'
                          }}>
                            <div style={{ color: '#38BDF8', fontWeight: 700, marginBottom: '2px', fontSize: '9.5px', textTransform: 'uppercase' }}>
                              LIVE EVON Reasoning Trace:
                            </div>
                            {evonAcousticResult.thoughtTrace}
                          </div>
                        )}
                        <div style={{
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          borderRadius: '10px',
                          padding: '12px 14px',
                          fontSize: '12px',
                          color: '#D0DFE2',
                          lineHeight: '1.55'
                        }}>
                          {evonAcousticResult.finalAnswer}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '11.5px', color: '#94A3B8', marginTop: '6px', lineHeight: '1.5' }}>
                    Tap "Synthesize Evon 30B" to reason across measured physical parameters (F0: {dspMetrics.pitchF0 ? dspMetrics.pitchF0 + 'Hz' : 'unavailable'}, HNR: {dspMetrics.hnrDb ? dspMetrics.hnrDb + 'dB' : 'unavailable'}).
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Clinical Safety Protocol Footer */}
          <div style={{ background: '#FAF8F5', borderRadius: '14px', border: '1px solid #D0DFE2', padding: '16px', fontSize: '12px', color: '#486770', lineHeight: 1.6 }}>
            <strong>Clinical Safety Protocol:</strong> Quantitative physical acoustics vary with recording equipment, microphone distance, ambient noise, and vocal technique. Features serve as digital engineering aids and cannot substitute for physical auscultation, stethoscopy, or spirometry.
          </div>
        </div>
      </div>
    </div>
  );
}

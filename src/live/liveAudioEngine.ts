/**
 * Real-Time Audio Capture (anti-aliased 16kHz PCM16) & Gapless Playback Engine (24kHz PCM16)
 * with AnalyserNode amplitude tracking for lip-syncing and live microphone level metering.
 */

export function downsampleFloat32To16k(
  float32: Float32Array,
  inputSampleRate: number,
): Float32Array {
  const targetRate = 16000;
  if (inputSampleRate <= 0 || Math.abs(inputSampleRate - targetRate) < 100) {
    return float32;
  }

  const ratio = inputSampleRate / targetRate;
  const newLen = Math.max(1, Math.floor(float32.length / ratio));
  const out = new Float32Array(newLen);

  if (ratio > 1) {
    // Boxcar anti-aliasing average over each target sample window
    for (let i = 0; i < newLen; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(float32.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = start; j < end; j += 1) {
        sum += float32[j];
      }
      out[i] = sum / (end - start);
    }
  } else {
    // Upsample linearly if input rate is below 16kHz
    for (let i = 0; i < newLen; i += 1) {
      const srcIdx = i * ratio;
      const idx0 = Math.floor(srcIdx);
      const idx1 = Math.min(float32.length - 1, idx0 + 1);
      const frac = srcIdx - idx0;
      out[i] = float32[idx0] * (1 - frac) + float32[idx1] * frac;
    }
  }

  return out;
}

export function float32ToPcm16Base64(float32: Float32Array, inputSampleRate: number): string {
  const samples = downsampleFloat32To16k(float32, inputSampleRate);
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const sampleCount = Math.floor(byteLen / 2);
  const float32 = new Float32Array(sampleCount);

  for (let i = 0; i < sampleCount; i += 1) {
    const lo = binary.charCodeAt(i * 2);
    const hi = binary.charCodeAt(i * 2 + 1);
    let val = (hi << 8) | lo;
    if (val >= 0x8000) val -= 0x10000;
    float32[i] = val / 0x8000;
  }
  return float32;
}

export function computeTimeDomainRms(timeBytes: Uint8Array): number {
  if (timeBytes.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < timeBytes.length; i += 1) {
    const centered = (timeBytes[i] - 128) / 128;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / timeBytes.length);
  // Scale typical human mic speech RMS (~0.02..0.28) cleanly into 0..1
  return Math.min(1, Math.max(0, rms * 4.5));
}

export class PcmPreRollBuffer {
  private readonly capacity: number;
  private readonly frames: string[] = [];

  constructor(capacity = 12) {
    this.capacity = Math.max(1, capacity);
  }

  public push(frame: string): void {
    if (!frame) return;
    if (this.frames.length >= this.capacity) {
      this.frames.shift();
    }
    this.frames.push(frame);
  }

  public drain(): string[] {
    if (this.frames.length === 0) return [];
    const copy = [...this.frames];
    this.frames.length = 0;
    return copy;
  }

  public clear(): void {
    this.frames.length = 0;
  }

  public get size(): number {
    return this.frames.length;
  }
}

const WORKLET_PROCESSOR_SOURCE = `
class JuthoorMicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = new Float32Array(2048);
    this._offset = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    for (let i = 0; i < channel.length; i++) {
      this._buffer[this._offset++] = channel[i];
      if (this._offset >= this._buffer.length) {
        const copy = new Float32Array(this._buffer);
        this.port.postMessage(copy.buffer, [copy.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('juthoor-mic-processor', JuthoorMicProcessor);
`;

export class LiveAudioEngine {
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private inputAnalyser: AnalyserNode | null = null;
  private outputGain: GainNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private inputTimeBins: Uint8Array<ArrayBuffer> | null = null;

  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micProcessor: ScriptProcessorNode | null = null;
  private micWorklet: AudioWorkletNode | null = null;
  private silentMonitor: GainNode | null = null;

  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private micMuted = false;
  private outputMuted = false;
  private preRoll = new PcmPreRollBuffer(12);

  private createAudioContext(preferredRate?: number): AudioContext {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (preferredRate) {
      try {
        return new AudioCtx({ sampleRate: preferredRate });
      } catch {
        return new AudioCtx();
      }
    }
    return new AudioCtx();
  }

  public async ensureOutputReady(): Promise<void> {
    if (!this.outputCtx) {
      this.outputCtx = this.createAudioContext(24000);
      this.analyser = this.outputCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.45;
      this.outputGain = this.outputCtx.createGain();
      this.outputGain.gain.value = this.outputMuted ? 0 : 1;

      this.analyser.connect(this.outputGain);
      this.outputGain.connect(this.outputCtx.destination);
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.nextStartTime = this.outputCtx.currentTime;
    }

    if (this.outputCtx.state === 'suspended') {
      await this.outputCtx.resume();
    }
  }

  public async startMicrophone(
    onAudioChunk: (base64Pcm16: string) => void,
    onTrackEnded?: () => void,
  ): Promise<void> {
    this.stopMicrophone();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      throw Object.assign(new Error('Mic API unavailable'), { name: 'NotSupportedError' });
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    this.micStream = stream;

    const tracks = stream.getAudioTracks();
    if (tracks.length === 0) {
      this.stopMicrophone();
      throw Object.assign(new Error('No audio track'), { name: 'NotFoundError' });
    }

    tracks[0].onended = () => {
      this.stopMicrophone();
      onTrackEnded?.();
    };

    // Use the browser's native sample rate on inputCtx so MediaStreamSource never hits rate mismatch
    this.inputCtx = this.createAudioContext();
    if (this.inputCtx.state === 'suspended') {
      await this.inputCtx.resume();
    }

    const nativeRate = this.inputCtx.sampleRate || 48000;
    this.micSource = this.inputCtx.createMediaStreamSource(stream);
    this.inputAnalyser = this.inputCtx.createAnalyser();
    this.inputAnalyser.fftSize = 256;
    this.inputAnalyser.smoothingTimeConstant = 0.35;
    this.inputTimeBins = new Uint8Array(new ArrayBuffer(this.inputAnalyser.fftSize));

    // Keep strong instance reference on silentMonitor so V8 never garbage-collects the graph
    this.silentMonitor = this.inputCtx.createGain();
    this.silentMonitor.gain.value = 0;

    this.micSource.connect(this.inputAnalyser);

    let workletConnected = false;
    if (
      typeof AudioWorkletNode !== 'undefined' &&
      this.inputCtx.audioWorklet &&
      typeof this.inputCtx.audioWorklet.addModule === 'function'
    ) {
      let blobUrl: string | null = null;
      try {
        const blob = new Blob([WORKLET_PROCESSOR_SOURCE], { type: 'application/javascript' });
        blobUrl = URL.createObjectURL(blob);
        await this.inputCtx.audioWorklet.addModule(blobUrl);
        if (!this.inputCtx || !this.inputAnalyser || !this.silentMonitor) {
          return;
        }
        const worklet = new AudioWorkletNode(this.inputCtx, 'juthoor-mic-processor');
        worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
          if (this.micMuted) return;
          const samples = new Float32Array(event.data);
          onAudioChunk(float32ToPcm16Base64(samples, nativeRate));
        };
        this.inputAnalyser.connect(worklet);
        worklet.connect(this.silentMonitor);
        this.silentMonitor.connect(this.inputCtx.destination);
        this.micWorklet = worklet;
        workletConnected = true;
      } catch {
        workletConnected = false;
      } finally {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
      }
    }

    if (!workletConnected && this.inputCtx && this.inputAnalyser && this.silentMonitor) {
      const processor = this.inputCtx.createScriptProcessor(2048, 1, 1);
      processor.onaudioprocess = (event) => {
        if (this.micMuted) return;
        const channel = event.inputBuffer.getChannelData(0);
        onAudioChunk(float32ToPcm16Base64(channel, nativeRate));
      };
      this.inputAnalyser.connect(processor);
      processor.connect(this.silentMonitor);
      this.silentMonitor.connect(this.inputCtx.destination);
      this.micProcessor = processor;
    }
  }

  public pushPreRollFrame(frame: string): void {
    this.preRoll.push(frame);
  }

  public drainPreRollFrames(): string[] {
    return this.preRoll.drain();
  }

  public clearPreRoll(): void {
    this.preRoll.clear();
  }

  public stopMicrophone(): void {
    this.preRoll.clear();
    if (this.micWorklet) {
      this.micWorklet.port.onmessage = null;
      try {
        this.micWorklet.disconnect();
      } catch {
        // Ignore
      }
      this.micWorklet = null;
    }
    if (this.micProcessor) {
      this.micProcessor.onaudioprocess = null;
      try {
        this.micProcessor.disconnect();
      } catch {
        // Ignore
      }
      this.micProcessor = null;
    }
    if (this.silentMonitor) {
      try {
        this.silentMonitor.disconnect();
      } catch {
        // Ignore
      }
      this.silentMonitor = null;
    }
    if (this.inputAnalyser) {
      try {
        this.inputAnalyser.disconnect();
      } catch {
        // Ignore
      }
      this.inputAnalyser = null;
    }
    this.inputTimeBins = null;

    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // Ignore
      }
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      this.micStream = null;
    }
    if (this.inputCtx) {
      this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }
  }

  public getInputAmplitude(): number {
    if (!this.inputAnalyser || !this.inputTimeBins || !this.micStream || this.micMuted) {
      return 0;
    }
    this.inputAnalyser.getByteTimeDomainData(this.inputTimeBins);
    return computeTimeDomainRms(this.inputTimeBins);
  }

  public playPcm24kChunk(base64: string, onAllPlaybackIdle?: () => void): void {
    if (!this.outputCtx || !this.analyser) return;
    if (this.outputCtx.state === 'suspended') {
      this.outputCtx.resume().catch(() => {});
    }

    const floatSamples = pcm16Base64ToFloat32(base64);
    if (floatSamples.length === 0) return;

    const buffer = this.outputCtx.createBuffer(1, floatSamples.length, 24000);
    buffer.getChannelData(0).set(floatSamples);

    const src = this.outputCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.analyser);

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now + 0.015) {
      this.nextStartTime = now + 0.025;
    }

    src.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
    this.activeSources.add(src);

    src.onended = () => {
      this.activeSources.delete(src);
      if (this.activeSources.size === 0 && onAllPlaybackIdle) {
        onAllPlaybackIdle();
      }
    };
  }

  public interruptPlayback(): void {
    for (const src of this.activeSources) {
      src.onended = null;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  public isActivelyPlayingAudio(): boolean {
    return this.activeSources.size > 0;
  }

  public getOutputAmplitude(): number {
    if (!this.analyser || !this.freqBins || this.activeSources.size === 0) {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    let sum = 0;
    const count = Math.min(36, this.freqBins.length);
    for (let i = 2; i < count; i += 1) {
      sum += this.freqBins[i];
    }
    const avg = sum / Math.max(1, count - 2);
    return Math.min(1, Math.max(0, avg / 135));
  }

  public setMicMuted(muted: boolean) {
    this.micMuted = muted;
  }

  public setOutputMuted(muted: boolean) {
    this.outputMuted = muted;
    if (this.outputGain && this.outputCtx) {
      this.outputGain.gain.setTargetAtTime(muted ? 0 : 1, this.outputCtx.currentTime, 0.02);
    }
  }

  public dispose(): void {
    this.interruptPlayback();
    this.stopMicrophone();
    if (this.outputCtx) {
      this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }
    this.analyser = null;
    this.outputGain = null;
    this.freqBins = null;
  }
}

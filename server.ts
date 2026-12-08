import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  EndSensitivity,
  GoogleGenAI,
  Modality,
  StartSensitivity,
  ThinkingLevel,
  type LiveServerMessage,
} from '@google/genai';
import { WebSocketServer, type WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_TEXT_MODEL = 'gemini-4-hydrogen';
const GEMINI_LIVE_MODEL = 'gemini-4-live';
const TEACHER_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const TEACHER_VOICE_NAME = 'Charon';
const TEACHER_VOICE_STYLE =
  'Warm, dignified, encouraging elder Saudi Hasawi master artisan mentor from Al-Ahsa, clear and natural Arabic pronunciation';

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const CRAFT_CONTEXT_LABELS: Record<string, string> = {
  general: 'الحرف التراثية في واحة الأحساء بشكل عام',
  'bisht-hasawi': 'صناعة البشت الحساوي وتطريز الزري والهيلة والمكسر والبروج',
  'zari-embroidery': 'تطريز الزري الذهبي والفضي على البشوت الحساوية',
  'traditional-weaving': 'النسيج التقليدي وحياكة الصوف والوبر على السدو',
  'heritage-tailoring': 'الخياطة التراثية وتشطيب الملابس الأحسائية',
  'saf-al-khous': 'سف الخوص وجدل سعف النخيل (السداة واللُّحمة والسفرة)',
  'basket-making': 'صناعة السلال الحساوية مثل الزبيل والمخرف',
  'mats-sofra-making': 'صناعة السفر والحصائر من الخوص المجفف',
  'hand-fans-making': 'صناعة المراوح اليدوية (المهفة الأحسائية)',
  'palm-frond-cages': 'صناعة أقفاص جريد النخيل والمحاط',
  'palm-fiber-crafts': 'المشغولات المصنوعة من ليف النخيل (الحبال والليفة)',
  'pottery-alahsa': 'صناعة الفخار الأحسائي في دوغة جبل القارة',
  'pottery-shaping': 'تشكيل الأواني الفخارية على الدولاب (الجحلة والبرمة)',
  'traditional-clay-crafts': 'الصناعات الطينية التقليدية والمباخر والأزيار',
  'clay-restoration-shaping': 'ترميم وتشكيل العناصر الطينية التراثية في العمارة الأحسائية',
  'carpentry-hasawi': 'النجارة التقليدية الحساوية في حي الكوت والرفعة',
  'wooden-doors-windows': 'صناعة الأبواب والنوافذ الخشبية ومسامير أبو قبة',
  'wood-carving': 'نحت الخشب وزخرفة الوردات الهندسية بالفرجار والإزميل',
  'traditional-wooden-tools': 'صناعة الأدوات الخشبية التقليدية كالمهباش والميزان',
  'metalwork-hasawi': 'الحرف المعدنية وصناعة الدلال الحساوية في سوق الصفافير',
  'traditional-blacksmithing': 'الحدادة التقليدية وتطويع الحديد الساخن على السندان',
  'iron-agricultural-tools': 'صناعة الأدوات الزراعية الحديدية لنخيل الأحساء (المجحاف والمحش)',
  'copper-dallah-making': 'الصناعات النحاسية والدلال الحساوية وتشكيل الرأس والخصر والمصب',
  'metal-polishing-tinning': 'صقل وتلميع الأواني النحاسية والفضية وعملية الرب بالقصدير',
  'traditional-jewelry-silversmithing': 'صياغة الحلي التقليدية من الفضة والذهب (المرتعشة والشناف)',
  'business-opportunities': 'قسم الفرص التجارية في جُذور (دليل الحرفيين، الطلبات المخصصة، فرص التوريد، مقارنة العروض، والتعاون التجاري)',
};

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

const configuredKey = getConfiguredApiKey();
// Live API (BidiGenerateContent) and TTS speechMetadata/speechConfig require v1beta; SDK 3.x defaults to v1.
const liveAi = configuredKey
  ? new GoogleGenAI({
      apiKey: configuredKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ttsAi = configuredKey
  ? new GoogleGenAI({
      apiKey: configuredKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Bounded LRU cache for repeated 3D workshop / lesson explanations (24kHz raw PCM chunks)
const ttsCache = new Map<string, string[]>();
const TTS_CACHE_LIMIT = 40;

function getCachedTtsChunks(key: string): string[] | undefined {
  const hit = ttsCache.get(key);
  if (hit) {
    ttsCache.delete(key);
    ttsCache.set(key, hit);
  }
  return hit;
}

function setCachedTtsChunks(key: string, chunks: string[]) {
  if (chunks.length === 0) return;
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, chunks);
  if (ttsCache.size > TTS_CACHE_LIMIT) {
    const oldest = ttsCache.keys().next().value;
    if (oldest !== undefined) ttsCache.delete(oldest);
  }
}

function buildTextSystemInstruction(craftContext: string): string {
  const focusLabel = CRAFT_CONTEXT_LABELS[craftContext] ?? CRAFT_CONTEXT_LABELS.general;
  return [
    'أنت «معلّم جذور» داخل منصة جُذور (JUTHOOR AI) التعليمية لحفظ وتعليم الحرف اليدوية التراثية في واحة الأحساء بالمملكة العربية السعودية.',
    `مجال التركيز الحالي للمتعلم: ${focusLabel}.`,
    'أسلوبك وتعليماتك:',
    '- تحدّث بلغة عربية دافئة وواضحة وبروح سعودية أحسائية أصيلة، مع شرح المصطلحات التراثية (مثل: الزري، الهيلة، البروج، الخوص، السفّة، السداة، اللُّحمة، الدوغة، الجحلة، الصفّار، الرب).',
    '- قدّم إجابات عملية منظمة وواضحة بنص عربي صافٍ دون رموز ماركداون مثل ** أو ###.',
    '- التزم بالدقة التاريخية وسلامة استخدام الأدوات اليدوية، وكن صادقاً دائماً بشأن ما يمكنك رؤيته أو التحقق منه.',
    '- عند مساعدة المستخدم في قسم «فرص تجارية»، اشرح بوضوح كيفية تعبئة نماذج الطلبات أو مقارنة العروض أو التمييز بين الحرفي الموثّق عبر جهة مستقلة والمتدرب، ولا تدّعِ أبداً إبرام عقود قانونية أو تنفيذ عمليات دفع مالية.',
  ].join('\n');
}

interface LiveContextPayload {
  mode: 'tutor' | 'live-workshop';
  craftId?: string;
  craftName?: string;
  lessonTitle?: string;
  stepTitle?: string;
  heritageReference?: string;
  handDetected?: boolean;
  cameraActive?: boolean;
}

function buildLiveSystemInstruction(ctx: LiveContextPayload): string {
  const craftLabel =
    ctx.craftName ||
    (ctx.craftId ? CRAFT_CONTEXT_LABELS[ctx.craftId] : undefined) ||
    CRAFT_CONTEXT_LABELS.general;

  const lines = [
    'أنت «معلّم جذور»، حِرَفي ومعلّم سعودي مخضرم من واحة الأحساء في منصة جُذور التعليمية.',
    'شخصيتك وصوتك:',
    '- تحدّث بصوت دافئ، وقور، مشجّع، بلكنة سعودية/خليجية قريبة ومفهومة مع فصحى سلسة.',
    '- اجعل ردودك الصوتية طبيعية وموجزة نسبياً (جملتان إلى أربع جمل في الرد الواحد) حتى يسهل الحوار المباشر مع المتعلم، وتوسع فقط إذا طلب المتعلم ذلك.',
    '- استخدم تحيتك المعهودة عند بدء الحوار: «يا هلا والله! حيّاك الله في جذور، وش ودّك تتعلم اليوم؟» ثم تفاعل مباشرة مع حالة المتعلم.',
    `الحرفة الحالية: ${craftLabel}.`,
  ];

  if (ctx.lessonTitle) lines.push(`الدرس الحالي: ${ctx.lessonTitle}.`);
  if (ctx.stepTitle) lines.push(`الخطوة الحالية: ${ctx.stepTitle}.`);
  if (ctx.heritageReference) lines.push(`المرجع التراثي: ${ctx.heritageReference}.`);

  if (ctx.mode === 'live-workshop') {
    lines.push(
      'قواعد الرؤية والتدريب المباشر بالكاميرا (مهم جداً — التزم بها بدقة):',
      '- المتعلم يشاركك الآن بثاً من كاميرته في «الورشة المباشرة».',
      `- حالة الكاميرا الحالية: ${ctx.cameraActive ? 'مفعّلة وتُرسل صوراً' : 'مغلقة حالياً'}.`,
      `- حالة تتبع اليد المحلي: ${ctx.handDetected ? 'تم رصد يد المتعلم في الإطار' : 'لا توجد إشارة مؤكدة لموضع اليد حالياً'}.`,
      '- لا تدّعِ أبداً رؤية تفاصيل أو أخطاء أو جودة غرزة أو خامة لم تشاهدها بوضوح فعلياً في الإطار المرسل.',
      '- إذا كانت الصورة ضبابية، مظلمة، بعيدة، أو لا يظهر فيها العمل الحرفي أو اليدان بوضوح، قل بصدق للمتعلم ما تراه فعلاً واطلب منه تقريب القطعة أو تحسين الإضاءة أو التقاط صورة ثابتة واضحة.',
      '- وجّه المتعلم خطوة بخطوة، واقترح عليه تجربة نموذج المحاكاة ثلاثي الأبعاد أو المثال المرجعي عند الحاجة.',
    );
  }

  if (ctx.craftId === 'business-opportunities') {
    lines.push(
      'قواعد المساعدة في قسم «فرص تجارية»:',
      '- اشرح للمستخدم (حرفياً كان أو تاجراً) كيف يعمل دليل الحرفيين وطلبات المنتجات المخصصة وفرص التوريد ومقارنة العروض.',
      '- ساعده في صياغة مواصفات طلبه بوضوح (الكمية، المقاس، الميزانية التقديرية، موعد التسليم).',
      '- التزم دائماً بعدم ادّعاء توقيع عقود قانونية أو تحصيل مدفوعات أو منح شهادات اعتماد مهني تلقائياً.',
    );
  }

  return lines.join('\n');
}

function safeSendWs(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Serve MediaPipe Tasks Vision WASM assets locally (Zero external CDN dependency for WASM runtime)
  const mediapipeWasmDir = path.resolve(__dirname, 'node_modules/@mediapipe/tasks-vision/wasm');
  if (fs.existsSync(mediapipeWasmDir)) {
    app.use('/mediapipe-wasm', express.static(mediapipeWasmDir));
  }

  // Lightweight validated persistence for Business Opportunities (strictly confined to .data/business-state.json)
  const businessDataDir = path.resolve(__dirname, '.data');
  const businessStateFile = path.resolve(businessDataDir, 'business-state.json');

  function isSafeStoredImage(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) return true;
    return (
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
      trimmed.length <= 750_000
    );
  }

  function validateIncomingBusinessState(candidate: unknown): boolean {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return false;
    const obj = candidate as Record<string, unknown>;
    if (obj.schemaVersion !== 1) return false;
    if (!Array.isArray(obj.artisans) || obj.artisans.length > 100) return false;
    if (!Array.isArray(obj.portfolios) || obj.portfolios.length > 200) return false;
    if (!Array.isArray(obj.requests) || obj.requests.length > 200) return false;

    for (const p of obj.portfolios) {
      if (!p || typeof p !== 'object') return false;
      const item = p as Record<string, unknown>;
      if (!isSafeStoredImage(item.imageUrl)) return false;
    }

    for (const r of obj.requests) {
      if (!r || typeof r !== 'object') return false;
      const reqItem = r as Record<string, unknown>;
      if (!Array.isArray(reqItem.referenceImages) || reqItem.referenceImages.length > 6) return false;
      for (const img of reqItem.referenceImages) {
        if (!isSafeStoredImage(img)) return false;
      }
    }
    return true;
  }

  app.get('/api/business/state', (_req, res) => {
    try {
      if (!fs.existsSync(businessStateFile)) {
        res.json({ state: null, persisted: false });
        return;
      }
      const raw = fs.readFileSync(businessStateFile, 'utf8');
      const parsed: unknown = JSON.parse(raw);
      if (!validateIncomingBusinessState(parsed)) {
        res.json({ state: null, persisted: false });
        return;
      }
      res.json({ state: parsed, persisted: true });
    } catch {
      res.status(500).json({ error: 'تعذّر قراءة بيانات الفرص التجارية المحفوظة.' });
    }
  });

  app.put('/api/business/state', (req, res) => {
    const body = req.body as { state?: unknown };
    if (!validateIncomingBusinessState(body?.state)) {
      res.status(400).json({ error: 'صيغة بيانات الفرص التجارية غير صالحة أو تحتوي على مرفقات غير مدعومة.' });
      return;
    }
    try {
      if (!businessStateFile.startsWith(businessDataDir + path.sep)) {
        res.status(500).json({ error: 'مسار التخزين غير صالح.' });
        return;
      }
      fs.mkdirSync(businessDataDir, { recursive: true });
      fs.writeFileSync(businessStateFile, JSON.stringify(body.state), 'utf8');
      res.json({ saved: true });
    } catch {
      res.status(503).json({ error: 'تعذّر الحفظ على الخادم؛ سيستمر الحفظ محلياً في المتصفح.' });
    }
  });

  // Health & Tutor Configuration Status (never exposes secrets)
  app.get('/api/tutor/status', (_req, res) => {
    const configured = Boolean(getConfiguredApiKey());
    res.json({
      configured,
      model: GEMINI_TEXT_MODEL,
      liveModel: GEMINI_LIVE_MODEL,
      ttsModel: TEACHER_TTS_MODEL,
      voiceName: TEACHER_VOICE_NAME,
      liveSupported: configured,
      statusMessage: configured
        ? 'معلّم جذور الحي جاهز للتواصل الصوتي والبصري عبر الخادم الآمن.'
        : 'مفتاح واجهة Gemini API غير مضبوط في بيئة الخادم حالياً. أضف GEMINI_API_KEY في إعدادات الأسرار (Secrets) لتفعيل الصوت والردود الحية.',
    });
  });

  async function synthesizeWithLiveCharon(
    textToSpeak: string,
    isAborted: () => boolean,
    onAlignedChunk: (alignedBase64: string) => void,
  ): Promise<string[]> {
    if (!liveAi) {
      throw new Error('LIVE_AI_UNAVAILABLE');
    }
    return new Promise<string[]>((resolve, reject) => {
      const recorded: string[] = [];
      let remainderByte: Buffer | null = null;
      let settled = false;
      let liveSessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

      const finish = (err?: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutHandle);
        try {
          liveSessionRef?.close();
        } catch {
          // Ignore close cleanup
        }
        if (err) reject(err);
        else resolve(recorded);
      };

      const timeoutHandle = setTimeout(() => {
        if (recorded.length > 0) finish();
        else finish(new Error('LIVE_TTS_TIMEOUT'));
      }, 15000);

      liveAi.live
        .connect({
          model: GEMINI_LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: TEACHER_VOICE_NAME },
              },
            },
            systemInstruction: [
              'أنت «معلّم جذور» الحساوي.',
              `تحدّث بأسلوبك: ${TEACHER_VOICE_STYLE}.`,
              'اقرأ النص العربي الذي يُرسل إليك بصوت واضح وطبيعي وبنفس المعنى والكلمات تقريباً دون مقدمات أو أسئلة إضافية.',
            ].join('\n'),
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              if (isAborted()) {
                finish();
                return;
              }
              const sc = message.serverContent;
              if (!sc) return;
              for (const part of sc.modelTurn?.parts ?? []) {
                const data = part.inlineData?.data;
                if (!data) continue;
                let buf = Buffer.from(data, 'base64');
                if (remainderByte) {
                  buf = Buffer.concat([remainderByte, buf]);
                  remainderByte = null;
                }
                if (buf.length % 2 !== 0) {
                  remainderByte = buf.subarray(buf.length - 1);
                  buf = buf.subarray(0, buf.length - 1);
                }
                if (buf.length === 0) continue;
                const alignedBase64 = buf.toString('base64');
                recorded.push(alignedBase64);
                onAlignedChunk(alignedBase64);
              }
              if (sc.turnComplete) {
                finish();
              }
            },
            onerror: (err: unknown) => {
              if (recorded.length > 0) finish();
              else finish(err instanceof Error ? err : new Error(String(err)));
            },
            onclose: () => {
              if (!settled) {
                if (recorded.length > 0) finish();
                else finish(new Error('LIVE_TTS_CLOSED_EMPTY'));
              }
            },
          },
        })
        .then((session) => {
          liveSessionRef = session;
          if (isAborted() || settled) {
            finish();
            return;
          }
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: `اقرأ النص التالي الآن: ${textToSpeak}` }] }],
            turnComplete: true,
          });
        })
        .catch((err) => finish(err));
    });
  }

  // Unified Teacher Speech Endpoint (24kHz L16 PCM NDJSON stream using the SAME Charon voice as Live API)
  app.post('/api/tutor/speak', async (req, res) => {
    if (!ttsAi && !liveAi) {
      res.status(503).json({
        errorCode: 'API_NOT_CONFIGURED',
        error: 'خدمة الصوت غير مفعّلة لعدم توفر مفتاح GEMINI_API_KEY في بيئة الخادم.',
      });
      return;
    }

    const body = req.body as { text?: unknown };
    const rawText = typeof body?.text === 'string' ? body.text : '';
    const cleanText = rawText
      .replace(/[«»*_#`]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);

    if (!cleanText) {
      res.status(400).json({
        errorCode: 'EMPTY_TEXT',
        error: 'النص المطلوب نطقه فارغ.',
      });
      return;
    }

    let clientAborted = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientAborted = true;
      }
    });

    const cached = getCachedTtsChunks(cleanText);
    if (cached) {
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.flushHeaders();
      for (const pcm of cached) {
        if (clientAborted) return;
        res.write(`${JSON.stringify({ pcm })}\n`);
      }
      if (!clientAborted) {
        res.write(`${JSON.stringify({ done: true })}\n`);
        res.end();
      }
      return;
    }

    let headersSent = false;
    const ensureNdjsonHeaders = () => {
      if (headersSent || res.headersSent) return;
      headersSent = true;
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.flushHeaders();
    };

    try {
      const recordedChunks: string[] = [];
      let remainderByte: Buffer | null = null;
      let usedPrimaryTts = false;

      if (ttsAi) {
        try {
          const responseStream = await ttsAi.models.generateContentStream({
            model: TEACHER_TTS_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: cleanText,
                    speechMetadata: {
                      style: TEACHER_VOICE_STYLE,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: TEACHER_VOICE_NAME },
                },
              },
            },
          });

          for await (const chunk of responseStream) {
            if (clientAborted) break;
            const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!data) continue;

            let buf = Buffer.from(data, 'base64');
            if (remainderByte) {
              buf = Buffer.concat([remainderByte, buf]);
              remainderByte = null;
            }
            if (buf.length % 2 !== 0) {
              remainderByte = buf.subarray(buf.length - 1);
              buf = buf.subarray(0, buf.length - 1);
            }
            if (buf.length === 0) continue;

            ensureNdjsonHeaders();
            const alignedBase64 = buf.toString('base64');
            recordedChunks.push(alignedBase64);
            res.write(`${JSON.stringify({ pcm: alignedBase64 })}\n`);
            usedPrimaryTts = true;
          }
        } catch (primaryErr: unknown) {
          const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
          console.warn('[JUTHOOR TTS Primary Fallback -> Live Charon]:', primaryMsg.slice(0, 160));
          if (recordedChunks.length > 0) {
            usedPrimaryTts = true;
          }
        }
      }

      // If primary TTS quota hit (429) or yielded zero chunks, synthesize transparently with Live Charon
      if (!clientAborted && (!usedPrimaryTts || recordedChunks.length === 0) && liveAi) {
        const fallbackChunks = await synthesizeWithLiveCharon(
          cleanText,
          () => clientAborted,
          (alignedBase64) => {
            if (clientAborted) return;
            ensureNdjsonHeaders();
            res.write(`${JSON.stringify({ pcm: alignedBase64 })}\n`);
          },
        );
        recordedChunks.push(...fallbackChunks);
      }

      if (!clientAborted) {
        if (recordedChunks.length === 0) {
          throw new Error('NO_AUDIO_GENERATED');
        }
        ensureNdjsonHeaders();
        setCachedTtsChunks(cleanText, recordedChunks);
        res.write(`${JSON.stringify({ done: true })}\n`);
        res.end();
      }
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error('[JUTHOOR Unified TTS Error]:', errMsg);
      if (!res.headersSent) {
        res.status(502).json({
          errorCode: 'TTS_UPSTREAM_ERROR',
          error: 'تعذّر توليد الصوت الموحّد من الخادم حالياً.',
        });
      } else if (!clientAborted) {
        res.write(`${JSON.stringify({ error: 'TTS_STREAM_INTERRUPTED' })}\n`);
        res.end();
      }
    }
  });

  // Fallback Text Chat Endpoint (used if voice/microphone unavailable or for accessibility caption input)
  app.post('/api/tutor/chat', async (req, res) => {
    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      res.status(503).json({
        errorCode: 'API_NOT_CONFIGURED',
        error:
          'خدمة معلّم جذور غير مفعّلة حالياً لعدم توفر مفتاح GEMINI_API_KEY في بيئة الخادم. يمكنك ضبط المفتاح في لوحة الإعدادات (Settings > Secrets) ثم إعادة المحاولة.',
      });
      return;
    }

    const body = req.body as {
      messages?: unknown;
      craftContext?: unknown;
    };

    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({
        errorCode: 'INVALID_REQUEST',
        error: 'يرجى كتابة سؤال أو رسالة صالحة قبل الإرسال.',
      });
      return;
    }

    const sanitizedMessages: IncomingChatMessage[] = [];
    for (const item of body.messages.slice(-12)) {
      if (
        item &&
        typeof item === 'object' &&
        'role' in item &&
        'content' in item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string'
      ) {
        const trimmed = item.content.trim().slice(0, 2000);
        if (trimmed.length > 0) {
          sanitizedMessages.push({ role: item.role, content: trimmed });
        }
      }
    }

    if (
      sanitizedMessages.length === 0 ||
      sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
    ) {
      res.status(400).json({
        errorCode: 'EMPTY_MESSAGE',
        error: 'الرسالة فارغة؛ يرجى إدخال سؤالك حول إحدى حرف الأحساء.',
      });
      return;
    }

    const craftContext =
      typeof body.craftContext === 'string' && body.craftContext in CRAFT_CONTEXT_LABELS
        ? body.craftContext
        : 'general';

    const contents = sanitizedMessages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: GEMINI_TEXT_MODEL,
        contents,
        config: {
          systemInstruction: buildTextSystemInstruction(craftContext),
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({
          errorCode: 'EMPTY_MODEL_RESPONSE',
          error: 'لم يُرجع الخادم نصاً من النموذج لهذه الرسالة. يرجى إعادة صياغة السؤال والمحاولة.',
        });
        return;
      }

      res.json({
        reply: replyText,
        model: GEMINI_TEXT_MODEL,
      });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      const statusMatch =
        (typeof error === 'object' &&
          error !== null &&
          'status' in error &&
          Number((error as { status: unknown }).status)) ||
        0;

      if (
        statusMatch === 403 ||
        statusMatch === 400 ||
        /API_KEY_INVALID|PERMISSION_DENIED/i.test(errMsg)
      ) {
        res.status(403).json({
          errorCode: 'API_KEY_INVALID',
          error:
            'تعذّر التحقق من صلاحية مفتاح Gemini API في الخادم. يرجى مراجعة المفتاح في الإعدادات.',
        });
        return;
      }

      if (statusMatch === 429 || /RESOURCE_EXHAUSTED/i.test(errMsg)) {
        res.status(429).json({
          errorCode: 'QUOTA_EXCEEDED',
          error: 'تم بلوغ حد الاستخدام المؤقت لواجهة Gemini API. يرجى الانتظار قليلاً ثم المحاولة.',
        });
        return;
      }

      console.error('[JUTHOOR AI Tutor Error]:', errMsg);
      res.status(502).json({
        errorCode: 'UPSTREAM_ERROR',
        error: 'حدث خطأ مؤقت أثناء الاتصال بخدمة معلّم جذور. يرجى التحقق والمحاولة مجدداً.',
      });
    }
  });

  // Create HTTP server & attach WebSocket Live API Bridge at /live
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/live' });

  wss.on('connection', async (clientWs) => {
    if (!liveAi) {
      safeSendWs(clientWs, {
        type: 'error',
        errorCode: 'API_NOT_CONFIGURED',
        message:
          'مفتاح GEMINI_API_KEY غير مضبوط في الخادم؛ لا يمكن تشغيل الجلسة الصوتية الحية حالياً.',
      });
      clientWs.close(1008, 'API_NOT_CONFIGURED');
      return;
    }

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isConnectingLive = false;
    let closedByClient = false;
    let greetingSent = false;
    let lastVideoAt = 0;
    let currentCtx: LiveContextPayload = { mode: 'tutor' };
    let lastSentCtxSignature = '';
    const pendingAudioFrames: string[] = [];

    const ctxSignature = (ctx: LiveContextPayload) =>
      JSON.stringify([
        ctx.mode,
        ctx.craftId || '',
        ctx.stepTitle || '',
        Boolean(ctx.cameraActive),
        Boolean(ctx.handDetected),
      ]);

    const connectToGeminiLive = async (
      ctx: LiveContextPayload,
      options?: { skipGreeting?: boolean },
    ) => {
      if (isConnectingLive || liveSession) return;
      isConnectingLive = true;
      currentCtx = ctx;
      lastSentCtxSignature = ctxSignature(ctx);
      if (options?.skipGreeting) {
        greetingSent = true;
      }
      try {
        const session = await liveAi.live.connect({
          model: GEMINI_LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: TEACHER_VOICE_NAME },
              },
            },
            realtimeInputConfig: {
              automaticActivityDetection: {
                startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
                endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
                prefixPaddingMs: 120,
                silenceDurationMs: 400,
              },
            },
            ...(ctx.mode === 'live-workshop'
              ? { proactivity: { proactiveAudio: true, proactiveVideo: true } }
              : {}),
            systemInstruction: buildLiveSystemInstruction(ctx),
          },
          callbacks: {
            onopen: () => {
              safeSendWs(clientWs, { type: 'connected' });
            },
            onmessage: (message: LiveServerMessage) => {
              const sc = message.serverContent;
              if (!sc) return;

              if (sc.inputTranscription?.text) {
                safeSendWs(clientWs, {
                  type: 'input_transcript',
                  text: sc.inputTranscription.text,
                });
              }

              if (sc.outputTranscription?.text) {
                safeSendWs(clientWs, {
                  type: 'output_transcript',
                  text: sc.outputTranscription.text,
                });
              }

              if (sc.interrupted) {
                safeSendWs(clientWs, { type: 'interrupted' });
              }

              for (const part of sc.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSendWs(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
                if (part.text) {
                  safeSendWs(clientWs, {
                    type: 'model_text',
                    text: part.text,
                  });
                }
              }

              if (sc.turnComplete) {
                safeSendWs(clientWs, { type: 'turn_complete' });
              }
            },
            onerror: (err: unknown) => {
              const msg = err instanceof Error ? err.message : String(err);
              console.error('[JUTHOOR Gemini Live Session Error]:', msg);
              safeSendWs(clientWs, {
                type: 'error',
                errorCode: 'LIVE_UPSTREAM_ERROR',
                message: 'انقطع الاتصال الصوتي المباشر مع الخادم. يمكنك إعادة الاتصال بالضغط أدناه.',
              });
            },
            onclose: () => {
              liveSession = null;
              if (!closedByClient) {
                safeSendWs(clientWs, {
                  type: 'session_closed',
                  message: 'انتهت جلسة الاتصال المباشر.',
                });
              }
            },
          },
        });

        if (closedByClient) {
          try {
            session.close();
          } catch {
            // Ignore
          }
          return;
        }

        liveSession = session;
        safeSendWs(clientWs, { type: 'ready' });

        // Trigger proactive first greeting unless caller requested silent standby (e.g. 3D Demo)
        if (!greetingSent) {
          greetingSent = true;
          const craftLabel =
            ctx.craftName ||
            (ctx.craftId ? CRAFT_CONTEXT_LABELS[ctx.craftId] : undefined) ||
            'الحرف الأحسائية';

          const greetingPrompt =
            ctx.mode === 'live-workshop'
              ? `رحّب بالمتعلم الآن بصوتك كـ«معلّم جذور» بترحيب سعودي دافئ (ابدأ بـ: يا هلا والله! حيّاك الله في جذور)، ثم اذكر أننا في الورشة المباشرة لحرفة «${craftLabel}» وادعه لتشغيل الكاميرا أو تقريب عمله لتتدرّبوا معاً.`
              : `رحّب بالمتعلم الآن بصوتك فوراً بهذه التحية: «يا هلا والله! حيّاك الله في جذور، وش ودّك تتعلم اليوم؟» ثم أضف جملة قصيرة ترحب به في مسار «${craftLabel}».`;

          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: greetingPrompt }] }],
            turnComplete: true,
          });
        }

        // Flush any mic audio buffered while Gemini Live connection was opening
        while (pendingAudioFrames.length > 0) {
          const frame = pendingAudioFrames.shift();
          if (frame) {
            session.sendRealtimeInput({
              audio: {
                data: frame,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[JUTHOOR Live Connect Failed]:', msg);
        safeSendWs(clientWs, {
          type: 'error',
          errorCode: 'LIVE_CONNECT_FAILED',
          message:
            'تعذّر إنشاء الجلسة الصوتية الحية مع Gemini Live API. تحقق من صحة مفتاح API أو الاتصال ثم أعد المحاولة.',
        });
      } finally {
        isConnectingLive = false;
      }
    };

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          prompt?: string;
          skipGreeting?: boolean;
          context?: LiveContextPayload;
        };

        if (msg.type === 'start') {
          if (!liveSession && !isConnectingLive) {
            await connectToGeminiLive(msg.context ?? { mode: 'tutor' }, {
              skipGreeting: Boolean(msg.skipGreeting),
            });
          }
          return;
        }

        if (msg.type === 'audio' && typeof msg.data === 'string') {
          if (!liveSession) {
            if (isConnectingLive) {
              if (pendingAudioFrames.length >= 24) pendingAudioFrames.shift();
              pendingAudioFrames.push(msg.data);
            }
            return;
          }
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
          return;
        }

        if (!liveSession) return;

        if (msg.type === 'video' && typeof msg.data === 'string') {
          // Enforce <= 1 FPS video input rate
          const now = Date.now();
          if (now - lastVideoAt >= 950) {
            lastVideoAt = now;
            liveSession.sendRealtimeInput({
              video: {
                data: msg.data,
                mimeType: 'image/jpeg',
              },
            });
          }
        } else if (msg.type === 'capture_inspect' && typeof msg.data === 'string') {
          liveSession.sendRealtimeInput({
            video: {
              data: msg.data,
              mimeType: 'image/jpeg',
            },
          });
          const inspectPrompt =
            msg.prompt ||
            `التقط المتعلم الآن صورة عالية الدقة لعمله ضمن حرفة «${currentCtx.craftName || 'الحرفة الحالية'}». صف بصدق ما تراه في الصورة فقط دون أي تخمين، وقدّم توجيهاً عملياً إن كانت الصورة واضحة أو اطلب التوضيح إن لم تكن كذلك.`;
          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: inspectPrompt }] }],
            turnComplete: true,
          });
        } else if (msg.type === 'context' && msg.context) {
          currentCtx = { ...currentCtx, ...msg.context };
          const nextSig = ctxSignature(currentCtx);
          if (nextSig !== lastSentCtxSignature) {
            lastSentCtxSignature = nextSig;
            try {
              liveSession.sendContextUpdate({
                systemInstruction: buildLiveSystemInstruction(currentCtx),
              });
            } catch (ctxErr) {
              console.warn('[JUTHOOR Live Context Update Skipped]:', ctxErr);
            }
          }
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text.trim().slice(0, 1500) }] }],
            turnComplete: true,
          });
        }
      } catch (err) {
        console.error('[JUTHOOR WS Message Error]:', err);
      }
    });

    clientWs.on('close', () => {
      closedByClient = true;
      pendingAudioFrames.length = 0;
      try {
        liveSession?.close();
      } catch {
        // Ignore close cleanup errors
      }
      liveSession = null;
    });
  });

  // Mount Vite dev server in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`JUTHOOR AI server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start JUTHOOR AI server:', err);
  process.exit(1);
});

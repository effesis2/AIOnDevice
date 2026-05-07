// All imports are lazy (via require) to prevent crashes on unsupported devices

const MODEL_ID = 'Qwen/Qwen2.5-0.5B-Instruct-GGUF/qwen2.5-0.5b-instruct-q2_k.gguf'
const MODEL_FILENAME = 'qwen2.5-0.5b-instruct-q2_k.gguf'
const MODEL_URL = `https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/${MODEL_FILENAME}?download=true`

// Minimum file size untuk verify download integrity (q2_k = ~415MB)
const EXPECTED_MIN_SIZE_BYTES = 400_000_000

export interface DownloadProgress {
  percentage: number
}

/**
 * Cek apakah native module llama.rn tersedia di runtime.
 */
export async function isNativeModuleAvailable(): Promise<{ available: boolean; reason?: string }> {
  try {
    const llamaModule = require('@react-native-ai/llama')
    if (!llamaModule || typeof llamaModule.isModelDownloaded !== 'function') {
      return { available: false, reason: 'Module AI tidak tersedia di perangkat ini.' }
    }
    await llamaModule.isModelDownloaded(MODEL_ID)
    return { available: true }
  } catch (err: any) {
    const msg = err?.message || String(err)
    if (
      msg.includes('JSI bindings') ||
      msg.includes('getConstants') ||
      msg.includes('Cannot read property') ||
      msg.includes('null is not') ||
      msg.includes('undefined is not') ||
      msg.includes('install')
    ) {
      return {
        available: false,
        reason: 'Smart AI tidak tersedia di perangkat ini.\n\nButuh device ARM64 atau emulator 64-bit.',
      }
    }
    return { available: true }
  }
}

/**
 * Get RNFS module safely
 */
function getRNFS(): any {
  try {
    return require('@dr.pogodin/react-native-fs')
  } catch {
    return null
  }
}

/**
 * Download model pakai react-native-fs.
 */
async function downloadModel(
  onProgress?: (progress: DownloadProgress) => void
): Promise<string> {
  const RNFS = getRNFS()
  if (!RNFS) {
    throw new Error('Module file system tidak tersedia.')
  }

  const storageDir = `${RNFS.DocumentDirectoryPath}/llama-models`
  const modelPath = `${storageDir}/${MODEL_FILENAME}`

  // Pastikan folder ada
  try {
    const dirExists = await RNFS.exists(storageDir)
    if (!dirExists) {
      await RNFS.mkdir(storageDir)
    }
  } catch (e: any) {
    throw new Error('Gagal buat folder: ' + (e?.message || e))
  }

  // Cek apakah file udah ada dan valid
  try {
    const exists = await RNFS.exists(modelPath)
    if (exists) {
      const stat = await RNFS.stat(modelPath)
      const fileSize = Number(stat.size)
      if (fileSize >= EXPECTED_MIN_SIZE_BYTES) {
        console.log('[ChatAI] Model verified:', fileSize, 'bytes')
        onProgress?.({ percentage: 100 })
        return modelPath
      }
      // Incomplete — hapus
      console.log('[ChatAI] Incomplete file:', fileSize, '. Removing...')
      await RNFS.unlink(modelPath)
    }
  } catch {}

  // Download
  console.log('[ChatAI] Downloading:', MODEL_URL)

  const { promise } = RNFS.downloadFile({
    fromUrl: MODEL_URL,
    toFile: modelPath,
    progressInterval: 1000,
    progressDivider: 1,
    begin: (res: any) => {
      console.log('[ChatAI] Begin, size:', res.contentLength)
    },
    progress: (res: any) => {
      try {
        const pct = res.contentLength > 0
          ? Math.min(Math.round((res.bytesWritten / res.contentLength) * 100), 99)
          : 0
        onProgress?.({ percentage: pct })
      } catch {}
    },
  })

  const result = await promise

  if (result.statusCode && result.statusCode >= 400) {
    try { await RNFS.unlink(modelPath) } catch {}
    throw new Error(`Download gagal (HTTP ${result.statusCode}).`)
  }

  // Verify
  try {
    const stat = await RNFS.stat(modelPath)
    const fileSize = Number(stat.size)
    console.log('[ChatAI] Downloaded:', fileSize, 'bytes')

    if (fileSize < EXPECTED_MIN_SIZE_BYTES) {
      throw new Error(`Download tidak lengkap (${Math.round(fileSize / 1_000_000)}MB / ~415MB). Tap Retry.`)
    }
  } catch (e: any) {
    if (e?.message?.includes('lengkap')) throw e
    throw new Error('Gagal verify file download.')
  }

  onProgress?.({ percentage: 100 })
  return modelPath
}

export class ChatAIEngine {
  private model: any = null
  private ready = false
  private _nativeAvailable: boolean | null = null

  async checkSupport(): Promise<{ available: boolean; reason?: string }> {
    if (this._nativeAvailable === true) return { available: true }
    if (this._nativeAvailable === false) {
      return { available: false, reason: 'Smart AI tidak tersedia di perangkat ini.' }
    }
    const result = await isNativeModuleAvailable()
    this._nativeAvailable = result.available
    return result
  }

  async initialize(onProgress?: (progress: DownloadProgress) => void) {
    if (this.ready) return

    try {
      // Cek native module
      const support = await this.checkSupport()
      if (!support.available) {
        throw new Error(support.reason || 'Smart AI tidak tersedia.')
      }

      // Download model
      const modelPath = await downloadModel(onProgress)

      // Load model ke memory
      const { llama } = require('@react-native-ai/llama')
      if (!llama || typeof llama.languageModel !== 'function') {
        throw new Error('Module llama tidak tersedia.')
      }

      console.log('[ChatAI] Loading model...')
      this.model = llama.languageModel(modelPath)

      if (!this.model || typeof this.model.prepare !== 'function') {
        throw new Error('Gagal buat model instance.')
      }

      await this.model.prepare()
      this.ready = true
      console.log('[ChatAI] Ready!')
    } catch (error: any) {
      this.ready = false
      this.model = null
      const msg = error?.message || String(error)
      // console.error('[ChatAI] Failed:', msg)

      if (
        msg.includes('JSI bindings') ||
        msg.includes('getConstants') ||
        msg.includes('Cannot read property') ||
        msg.includes('null is not') ||
        msg.includes('undefined is not') ||
        msg.includes('install')
      ) {
        throw new Error('Smart AI tidak tersedia di perangkat ini.\n\nButuh device ARM64 atau emulator 64-bit.')
      }
      throw error
    }
  }

  async generateResponse(chat: string): Promise<string> {
    if (!this.ready || !this.model) {
      throw new Error('Model belum siap.')
    }
    try {
      // Pakai direct completion dari llama context — lebih stable daripada ai SDK generateText
      const context = this.model.getContext()
      if (context && typeof context.completion === 'function') {
        const result = await context.completion({
          messages: [
            { role: 'system', content: 'You are AI Assistant.' },
            { role: 'user', content: chat },
          ],
          n_predict: 256, // limit output supaya ga hang
          temperature: 0.7,
          stop: ['</s>', '<|im_end|>', '<|endoftext|>'],
        })
        const text = result?.content || result?.text || ''
        if (text.trim().length > 0) {
          return text.trim()
        }
        throw new Error('Model ga generate output.')
      }
      
      // Fallback ke generateText kalau getContext ga available
      const { generateText } = require('ai')
      const { text } = await generateText({ model: this.model, prompt: chat })
      return text
    } catch (err: any) {
      // console.error('[ChatAI] Generate error:', err?.message || err)
      throw new Error('Gagal generate jawaban: ' + (err?.message || 'unknown error'))
    }
  }

  isReady(): boolean {
    return this.ready
  }

  async unload(): Promise<void> {
    try {
      if (this.model && typeof this.model.unload === 'function') {
        await this.model.unload()
      }
    } catch {}
    this.model = null
    this.ready = false
  }
}

export const chatAI = new ChatAIEngine()

import { utilityProcess } from 'electron'
import log from 'electron-log'
import { join } from 'node:path'
import type { GenerationDevice } from '../../shared/audio-generation'
import type { SynthesisInput, SynthesisMessage, SynthesizedAudio } from './audio-generation-worker'

export function synthesizeAudio(
  input: Omit<SynthesisInput, 'backend'>,
  device: GenerationDevice,
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void
): Promise<SynthesizedAudio> {
  signal.throwIfAborted()
  const backend = device === 'gpu' ? 'webgpu' : 'cpu'
  const worker = utilityProcess.fork(join(__dirname, 'audio-generation-worker.js'), [], {
    serviceName: 'UltraEnglish Audio Generation',
    stdio: 'pipe'
  })
  worker.stdout?.resume()
  worker.stderr?.on('data', (data: Buffer) => log.debug(data.toString().trim()))
  let cancel: (() => void) | undefined
  return new Promise<SynthesizedAudio>((resolve, reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
    worker.once('exit', (code) => {
      const error = new Error(`Synthesis process exited (${code})`)
      reject(device === 'gpu' ? new Error('device-unavailable', { cause: error }) : error)
    })
    worker.on('message', (message: SynthesisMessage) => {
      if (message.type === 'progress') onProgress(message.completed, message.total)
      else if (message.type === 'failed') reject(new Error(message.error))
      else resolve(message.result)
    })
    if (signal.aborted) cancel()
    else worker.postMessage({ ...input, backend } satisfies SynthesisInput)
  }).finally(() => {
    if (cancel) signal.removeEventListener('abort', cancel)
    worker.kill()
  })
}

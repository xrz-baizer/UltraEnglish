import { app, dialog } from 'electron'
import { access, copyFile, mkdir, rm } from 'fs/promises'
import { constants } from 'fs'
import { join, isAbsolute } from 'path'
import { randomUUID } from 'crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { models } from '../db'
import { configureModelDirectory, findExecutable, getUserModelsDir } from './whisper'
import log from 'electron-log'

export type StorageKind = 'models' | 'audios'

export async function readAudioDuration(filePath: string): Promise<number | null> {
  try {
    const { parseFile } = await import('music-metadata')
    const { format: { duration } } = await parseFile(filePath, { duration: true, skipCovers: true })
    if (duration !== undefined && Number.isFinite(duration) && duration >= 0) return duration
  } catch (error) {
    log.debug('Unable to read audio metadata:', error)
  }

  // Some Ogg codecs omit the duration in metadata but can be probed by FFmpeg.
  const ffprobe = findExecutable('ffprobe')
  if (!ffprobe) return null
  try {
    const { stdout } = await promisify(execFile)(ffprobe, [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', '-i', filePath
    ], { timeout: 5000 })
    const duration = Number.parseFloat(stdout.trim())
    return Number.isFinite(duration) && duration >= 0 ? duration : null
  } catch (error) {
    log.debug('Unable to probe audio duration:', error)
    return null
  }
}

export async function getAudioPreferences(): Promise<Record<string, unknown>> {
  const setting = await models.UserSetting.findOne({ where: { key: 'audio' } })
  return setting ? JSON.parse(setting.value) : {}
}
export async function initializeAudioStorage(): Promise<void> {
  const settings = await getAudioPreferences()
  configureModelDirectory(
    typeof settings.sttModelsDirectory === 'string' ? settings.sttModelsDirectory : ''
  )
}
export async function getAudioStorageDirectory(): Promise<string> {
  const settings = await getAudioPreferences()
  const custom = settings.audioStorageDirectory
  return typeof custom === 'string' && isAbsolute(custom)
    ? custom
    : join(app.getPath('userData'), 'audios')
}

export async function withAudioLibraryCopy(
  id: string,
  format: string,
  source: string,
  persist: (filePath: string) => Promise<void>
): Promise<void> {
  const directory = await getAudioStorageDirectory()
  await mkdir(directory, { recursive: true })
  const target = join(directory, `${id}.${format}`)
  await copyFile(source, target, constants.COPYFILE_EXCL)
  try {
    await persist(target)
  } catch (error) {
    await rm(target, { force: true }).catch((cleanupError: unknown) =>
      log.error('Failed to clean up audio import:', cleanupError)
    )
    throw error
  }
}
export async function getStoragePaths(): Promise<{ models: string; audios: string }> {
  return { models: getUserModelsDir(), audios: await getAudioStorageDirectory() }
}
export async function chooseStorageDirectory(kind: StorageKind): Promise<string | null> {
  if (kind !== 'models' && kind !== 'audios') throw new Error('Invalid storage kind')
  const paths = await getStoragePaths()
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory', 'createDirectory'],
    defaultPath: paths[kind]
  })
  if (result.canceled || !result.filePaths[0]) return null
  const directory = result.filePaths[0]
  await mkdir(directory, { recursive: true })
  await access(directory, constants.R_OK | constants.W_OK)
  const setting = await models.UserSetting.findOne({ where: { key: 'audio' } })
  const value = setting ? JSON.parse(setting.value) : {}
  value[kind === 'models' ? 'sttModelsDirectory' : 'audioStorageDirectory'] = directory
  if (setting) await setting.update({ value: JSON.stringify(value) })
  else
    await models.UserSetting.create({
      id: randomUUID(),
      key: 'audio',
      value: JSON.stringify(value)
    })
  if (kind === 'models') configureModelDirectory(directory)
  return directory
}

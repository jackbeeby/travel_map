import { execFile } from 'node:child_process'
import { rm } from 'node:fs/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)

const VIDEO_SIZE = 720 // pixels along the short side
const IMAGE_SIZE = 1600 // pixels along the long side
const THUMB_SIZE = 480
const TIME_LIMIT = 20 * 60 * 1000

// Only real photo and video files. Others, such as playlists, can make ffmpeg open
// files and addresses of their own.
const SAFE_INPUT = [
  '-protocol_whitelist', 'file',
  '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,gif,jpeg_pipe,png_pipe,webp_pipe,image2',
]
// Photos and videos can hold where they were taken. Leave that out.
const NO_METADATA = ['-map_metadata', '-1', '-map_chapters', '-1']

// The file itself is the problem, so trying again would not help.
export class BadFile extends Error {}

// Makes a small, web friendly copy and a still picture. Writes both next to
// `input`, and returns { kind, file, type, thumb }.
export async function convert(input) {
  const kind = await getKind(input)
  const thumb = `${input}.thumb.jpg`
  if (kind === 'image') {
    const file = `${input}.jpg`
    // iPhone photos (HEIC) are stored in tiles. ffmpeg only joins those when it is not
    // asked to do anything else, so making it smaller is a second step.
    const whole = `${input}.whole.jpg`
    try {
      await ffmpeg(input, ['-frames:v', '1', '-q:v', '2'], whole)
      await ffmpeg(whole, ['-vf', fitInside(IMAGE_SIZE), '-pix_fmt', 'yuvj420p', '-q:v', '4'], file)
    } finally {
      await rm(whole, { force: true })
    }
    await ffmpeg(file, ['-vf', fitInside(THUMB_SIZE), '-q:v', '5'], thumb)
    return { kind, file, type: 'image/jpeg', thumb }
  }

  const file = `${input}.mp4`
  await ffmpeg(input, [
    '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', shrinkVideo(VIDEO_SIZE), '-fpsmax', '30',
    // H.264 and AAC play everywhere. A lower crf looks better and takes more space.
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '2500k', '-bufsize', '5000k', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
    '-movflags', '+faststart', // starts playing before it is fully loaded
  ], file)
  // The filter picks a typical picture, as the first one is often black.
  await ffmpeg(file, ['-vf', `thumbnail=60,${fitInside(THUMB_SIZE)}`, '-frames:v', '1', '-q:v', '5'], thumb)
  return { kind, file, type: 'video/mp4', thumb }
}

// Gets the video from the page of a public reel, into `folder`. Returns where it is.
export async function downloadReel(link, folder) {
  try {
    const { stdout } = await run('yt-dlp', [
      '--ignore-config', '--no-cache-dir', '--no-playlist', '--max-filesize', '1G',
      '-f', 'b/bv*+ba', // one file with sound, or else the two joined
      '-o', `${folder}/video.%(ext)s`, '--print', 'after_move:filepath', '--', link,
    ], { timeout: 5 * 60 * 1000 })
    if (!stdout.trim()) throw new Error('no file')
    return stdout.trim()
  } catch (error) {
    console.error(`yt-dlp: ${error.code === 'ENOENT' ? 'it is not installed' : String(error.stderr || error.message).slice(0, 500)}`)
    throw new BadFile('Instagram did not give us this video. Try again later, or save the reel yourself and use "Add a video".')
  }
}

async function getKind(input) {
  const { stdout } = await tryFile('ffprobe', [
    '-v', 'error', ...SAFE_INPUT, '-show_entries', 'format=format_name:format_tags=major_brand:stream=codec_type', '-of', 'json', input,
  ])
  const { format, streams = [] } = JSON.parse(stdout)
  if (!streams.some((stream) => stream.codec_type === 'video')) throw new BadFile('There is no picture in this file.')
  // HEIC and AVIF photos use the same container as videos.
  const isPhoto = /_pipe$|^image2$/.test(format.format_name) || /^(heic|heix|mif1|avif)/.test(format.tags?.major_brand)
  return isPhoto ? 'image' : 'video'
}

const ffmpeg = (input, options, output) =>
  tryFile('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...SAFE_INPUT, '-i', input, ...options, ...NO_METADATA, output])

async function tryFile(program, options) {
  try {
    return await run(program, options, { timeout: TIME_LIMIT, maxBuffer: 10 * 1024 * 1024 })
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error(`${program} is not installed.`)
    console.error(`${program}: ${String(error.stderr).slice(0, 500)}`)
    throw new BadFile('This file could not be read as a photo or video.')
  }
}

// Never makes anything bigger.
function fitInside(size) {
  return `scale='min(${size},iw)':'min(${size},ih)':force_original_aspect_ratio=decrease`
}

// H.264 needs an even width and height, which -2 takes care of for the other side.
function shrinkVideo(size) {
  const short = (side) => `trunc(min(${size},${side})/2)*2`
  return `scale='if(gt(iw,ih),-2,${short('iw')})':'if(gt(iw,ih),${short('ih')},-2)'`
}

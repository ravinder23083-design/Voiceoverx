import { spawn, spawnSync } from 'node:child_process';

export const ffmpegAvailable = (() => {
  try { return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0; } catch { return false; }
})();

/** True if the buffer starts like an MP3 (ID3 tag or MPEG frame sync). */
export function looksLikeMp3(buf) {
  if (!buf || buf.length < 4) return false;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;       // "ID3"
  return buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;                            // frame sync
}

/** Remove a leading ID3v2 tag so chunks can be concatenated cleanly. */
export function stripId3(buf) {
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    return buf.subarray(10 + size);
  }
  return buf;
}

export function concatMp3(buffers) {
  return Buffer.concat(buffers.map((b, i) => (i === 0 ? b : stripId3(b))));
}

/** Genuine MP3 → WAV conversion with ffmpeg (16-bit PCM). */
export function mp3ToWav(mp3) {
  return new Promise((resolve, reject) => {
    if (!ffmpegAvailable) return reject(new Error('ffmpeg is not installed'));
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-f', 'wav', '-acodec', 'pcm_s16le', 'pipe:1']);
    const out = [];
    let err = '';
    const timer = setTimeout(() => p.kill('SIGKILL'), 60_000);
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      code === 0 && out.length ? resolve(Buffer.concat(out)) : reject(new Error(err.trim() || `ffmpeg exited with ${code}`));
    });
    p.stdin.on('error', () => {});
    p.stdin.end(mp3);
  });
}

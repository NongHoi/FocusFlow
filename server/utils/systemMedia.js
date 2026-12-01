import { spawn } from 'node:child_process';

const PS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]

function AwaitOp($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(1500) | Out-Null
  if ($netTask.IsCompleted -and -not $netTask.IsFaulted) { return $netTask.Result }
  return $null
}

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr pNotify);
  int UnregisterControlChangeNotify(IntPtr pNotify);
  int GetChannelCount(out uint pnChannelCount);
  int SetMasterVolumeLevel(float fLevelDB, Guid pguidEventContext);
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int GetMasterVolumeLevel(out float pfLevelDB);
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int SetChannelVolumeLevel(uint nChannel, float fLevelDB, Guid pguidEventContext);
  int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid pguidEventContext);
  int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int NotImpl1();
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumerator {}

public class SysAudio {
  private static IAudioEndpointVolume GetVol() {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
    IMMDevice dev;
    Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out dev));
    var iid = typeof(IAudioEndpointVolume).GUID;
    object obj;
    Marshal.ThrowExceptionForHR(dev.Activate(ref iid, 23, IntPtr.Zero, out obj));
    return (IAudioEndpointVolume)obj;
  }
  public static int GetVolume() {
    try {
      float v;
      GetVol().GetMasterVolumeLevelScalar(out v);
      return (int)Math.Round(v * 100);
    } catch { return 50; }
  }
  public static bool GetMute() {
    try {
      bool m;
      GetVol().GetMute(out m);
      return m;
    } catch { return false; }
  }
  public static void SetVolume(int pct) {
    try {
      float v = Math.Max(0f, Math.Min(1f, pct / 100f));
      GetVol().SetMasterVolumeLevelScalar(v, Guid.Empty);
    } catch {}
  }
  public static void SetMute(bool m) {
    try {
      GetVol().SetMute(m, Guid.Empty);
    } catch {}
  }
}
"@ -Language CSharp

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null

$mgr = AwaitOp ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$lastKey = ''
$lastArt = ''

function Get-MediaSnapshot($mgrObj) {
  $vol = [SysAudio]::GetVolume()
  $muted = [SysAudio]::GetMute()

  if (-not $mgrObj) {
    return @{ supported = $true; active = $false; volume = $vol; muted = $muted }
  }
  $session = $mgrObj.GetCurrentSession()
  if (-not $session) {
    $sessions = $mgrObj.GetSessions()
    if ($sessions -and $sessions.Count -gt 0) {
      $session = $sessions[0]
    }
  }
  if (-not $session) {
    return @{ supported = $true; active = $false; volume = $vol; muted = $muted }
  }

  $app = [string]$session.SourceAppUserModelId
  $info = AwaitOp ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
  $pb = $session.GetPlaybackInfo()
  $tl = $session.GetTimelineProperties()

  $title = if ($info) { [string]$info.Title } else { '' }
  $artist = if ($info) { [string]$info.Artist } else { '' }
  $album = if ($info) { [string]$info.AlbumTitle } else { '' }
  $status = if ($pb) { [string]$pb.PlaybackStatus } else { 'Closed' }
  $rate = if ($pb -and $null -ne $pb.PlaybackRate -and [double]$pb.PlaybackRate -gt 0) { [double]$pb.PlaybackRate } else { 1.0 }
  $rawPos = if ($tl) { [double]$tl.Position.TotalSeconds } else { 0.0 }
  $endSec = if ($tl) { [double]$tl.EndTime.TotalSeconds } else { 0.0 }
  $elapsedSinceUpdate = 0.0
  if ($status -eq 'Playing' -and $tl -and $tl.LastUpdatedTime.Year -gt 1970) {
    $diff = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds
    if ($diff -gt 0) { $elapsedSinceUpdate = $diff }
  }
  $exactPos = $rawPos + ($elapsedSinceUpdate * $rate)
  if ($exactPos -lt 0) { $exactPos = 0.0 }
  if ($endSec -gt 0 -and $exactPos -gt $endSec) { $exactPos = $endSec }
  $posMs = [int64][Math]::Round($exactPos * 1000)
  $endMs = [int64][Math]::Round([Math]::Max(0.0, $endSec) * 1000)
  $pos = [int][Math]::Floor($exactPos)
  $end = [int][Math]::Floor([Math]::Max(0.0, $endSec))

  $trackKey = "$app|$title|$artist|$album"
  if ($trackKey -ne $script:lastKey -or -not $script:lastArt) {
    if ($trackKey -ne $script:lastKey) {
      $script:lastKey = $trackKey
      $script:lastArt = ''
    }
    if ($info -and $info.Thumbnail) {
      try {
        $stream = AwaitOp ($info.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
        if ($stream -and $stream.Size -gt 0 -and $stream.Size -lt 2097152) {
          $size = [uint32]$stream.Size
          $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
          $loaded = AwaitOp ($reader.LoadAsync($size)) ([uint32])
          if ($loaded -gt 0) {
            $bytes = New-Object byte[] $loaded
            $reader.ReadBytes($bytes)
            $ct = if ($stream.ContentType) { [string]$stream.ContentType } else { 'image/jpeg' }
            $b64 = [Convert]::ToBase64String($bytes)
            $script:lastArt = "data:$ct;base64,$b64"
          }
          $reader.Dispose()
          $stream.Dispose()
        }
      } catch {
        $script:lastArt = ''
      }
    }
  }

  return @{
    supported = $true
    active = [bool]($title -or $artist -or $status -eq 'Playing' -or $status -eq 'Paused')
    app = $app
    title = $title
    artist = $artist
    album = $album
    status = $status
    playbackRate = $rate
    pos = $pos
    end = $end
    posMs = $posMs
    endMs = $endMs
    volume = $vol
    muted = $muted
    artworkDataUrl = $script:lastArt
  }
}

Write-Output 'READY'

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $cmd = $line.Trim()
  if (-not $cmd) { continue }

  try {
    if ($cmd.StartsWith('vol:')) {
      $pct = [int]$cmd.Substring(4)
      [SysAudio]::SetVolume($pct)
    } elseif ($cmd -eq 'mute:on') {
      [SysAudio]::SetMute($true)
    } elseif ($cmd -eq 'mute:off') {
      [SysAudio]::SetMute($false)
    } elseif ($cmd -eq 'mute:toggle') {
      [SysAudio]::SetMute((-not [SysAudio]::GetMute()))
    } elseif ($cmd -ne 'state' -and $mgr) {
      $session = $mgr.GetCurrentSession()
      if (-not $session) {
        $sessions = $mgr.GetSessions()
        if ($sessions -and $sessions.Count -gt 0) { $session = $sessions[0] }
      }
      if ($session) {
        if ($cmd -eq 'toggle') { AwaitOp ($session.TryTogglePlayPauseAsync()) ([bool]) | Out-Null }
        elseif ($cmd -eq 'play') { AwaitOp ($session.TryPlayAsync()) ([bool]) | Out-Null }
        elseif ($cmd -eq 'pause') { AwaitOp ($session.TryPauseAsync()) ([bool]) | Out-Null }
        elseif ($cmd -eq 'next') { AwaitOp ($session.TrySkipNextAsync()) ([bool]) | Out-Null; Start-Sleep -Milliseconds 120 }
        elseif ($cmd -eq 'prev') { AwaitOp ($session.TrySkipPreviousAsync()) ([bool]) | Out-Null; Start-Sleep -Milliseconds 120 }
        elseif ($cmd.StartsWith('seekMs:')) {
          $ms = [int64]$cmd.Substring(7)
          if ($ms -lt 0) { $ms = 0 }
          $ticks = [int64]($ms * 10000)
          AwaitOp ($session.TryChangePlaybackPositionAsync($ticks)) ([bool]) | Out-Null
          Start-Sleep -Milliseconds 80
        }
      }
    }
    $snap = Get-MediaSnapshot $mgr
    $json = $snap | ConvertTo-Json -Compress -Depth 4
    Write-Output $json
  } catch {
    Write-Output '{"supported":true,"active":false}'
  }
}
`;

let psProc = null;
let psReady = false;
let pendingQueue = [];
let stdoutBuffer = '';
let cachedSnapshot = { supported: process.platform === 'win32', active: false, volume: 50, muted: false, updatedAt: 0 };

function ensureWorker() {
  if (process.platform !== 'win32') return null;
  if (psProc && !psProc.killed) return psProc;

  psReady = false;
  stdoutBuffer = '';
  const encoded = Buffer.from(PS_SCRIPT, 'utf16le').toString('base64');
  psProc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
    stdio: ['pipe', 'pipe', 'ignore'],
    windowsHide: true,
  });

  psProc.stdout.setEncoding('utf8');
  psProc.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk;
    let idx;
    while ((idx = stdoutBuffer.indexOf('\n')) !== -1) {
      const line = stdoutBuffer.slice(0, idx).trim();
      stdoutBuffer = stdoutBuffer.slice(idx + 1);
      if (!line) continue;
      if (line === 'READY') {
        psReady = true;
        flushQueue();
        continue;
      }
      const current = pendingQueue.shift();
      if (current) {
        clearTimeout(current.timer);
        try {
          const parsed = JSON.parse(line);
          cachedSnapshot = { ...parsed, updatedAt: Date.now() };
          current.resolve(cachedSnapshot);
        } catch {
          current.resolve({ supported: true, active: false, updatedAt: Date.now() });
        }
      }
    }
  });

  psProc.on('exit', () => {
    psProc = null;
    psReady = false;
    while (pendingQueue.length > 0) {
      const item = pendingQueue.shift();
      clearTimeout(item.timer);
      item.resolve(cachedSnapshot);
    }
  });

  return psProc;
}

process.on('exit', () => {
  if (psProc && !psProc.killed) {
    try {
      psProc.kill();
    } catch {
      // Ignore exit cleanup error
    }
  }
});

function flushQueue() {
  if (!psProc || !psReady) return;
  for (const item of pendingQueue) {
    if (!item.sent) {
      item.sent = true;
      try {
        psProc.stdin.write(`${item.cmd}\n`);
      } catch {
        // Ignore pipe errors
      }
    }
  }
}

function sendWorkerCommand(cmd = 'state') {
  if (process.platform !== 'win32') {
    return Promise.resolve({ supported: false, active: false, volume: 50, muted: false, updatedAt: Date.now() });
  }
  ensureWorker();
  return new Promise((resolve) => {
    const entry = {
      cmd,
      sent: false,
      resolve,
      timer: setTimeout(() => {
        const idx = pendingQueue.indexOf(entry);
        if (idx !== -1) pendingQueue.splice(idx, 1);
        resolve(cachedSnapshot);
      }, 3000),
    };
    pendingQueue.push(entry);
    if (psReady && psProc) {
      entry.sent = true;
      try {
        psProc.stdin.write(`${cmd}\n`);
      } catch {
        clearTimeout(entry.timer);
        pendingQueue.pop();
        resolve(cachedSnapshot);
      }
    }
  });
}

export async function getSystemMediaSnapshot() {
  return sendWorkerCommand('state');
}

export async function controlSystemMedia(action) {
  const allowed = new Set(['toggle', 'play', 'pause', 'next', 'prev']);
  const cmd = allowed.has(action) ? action : 'state';
  return sendWorkerCommand(cmd);
}

export async function seekSystemMedia(positionSec) {
  const sec = Number(positionSec);
  if (!Number.isFinite(sec) || sec < 0) {
    return sendWorkerCommand('state');
  }
  const ms = Math.max(0, Math.round(sec * 1000));
  return sendWorkerCommand(`seekMs:${ms}`);
}

export async function setSystemVolume({ volume, muted, toggleMute }) {
  if (toggleMute) {
    return sendWorkerCommand('mute:toggle');
  }
  if (typeof muted === 'boolean') {
    await sendWorkerCommand(muted ? 'mute:on' : 'mute:off');
  }
  if (volume !== undefined && Number.isFinite(Number(volume))) {
    const pct = Math.max(0, Math.min(100, Math.round(Number(volume))));
    return sendWorkerCommand(`vol:${pct}`);
  }
  return sendWorkerCommand('state');
}

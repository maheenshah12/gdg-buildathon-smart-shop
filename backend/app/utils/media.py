import io
import json
import shutil
import subprocess
import tempfile
import warnings
from pathlib import Path
from PIL import Image, ImageOps, UnidentifiedImageError
from app.config import settings
from app.utils.core import DomainError

def image_bytes(raw,mime):
    if len(raw)>settings().max_image_size_mb*1024*1024: raise DomainError('Image exceeds size limit.',413)
    supported={'image/jpeg':'JPEG','image/png':'PNG','image/webp':'WEBP'}
    if mime not in supported: raise DomainError('Use JPEG, PNG or WebP.',415)
    try:
        with warnings.catch_warnings():
            warnings.simplefilter('error',Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(raw)) as im:
                if im.format!=supported[mime] or im.width*im.height>20_000_000 or max(im.size)>12000 or min(im.size)<16:
                    raise DomainError('Invalid image format or dimensions.',422)
                im.load(); clean=ImageOps.exif_transpose(im).convert('RGB'); clean.thumbnail((2400,2400))
                out=io.BytesIO(); clean.save(out,format='JPEG',quality=90)
                return out.getvalue(),'image/jpeg'
    except (UnidentifiedImageError,OSError,Image.DecompressionBombError,Image.DecompressionBombWarning):
        raise DomainError('Invalid or unsafe image.',422) from None

def audio_bytes(raw,mime):
    cfg=settings()
    if len(raw)>cfg.max_audio_size_mb*1024*1024: raise DomainError('Audio exceeds size limit.',413)
    mime=mime.split(';')[0].lower()
    supported={'audio/webm':'webm','video/webm':'webm','audio/ogg':'ogg','application/ogg':'ogg','audio/wav':'wav','audio/x-wav':'wav','audio/mpeg':'mp3','audio/mp3':'mp3'}
    if mime not in supported: raise DomainError('Use WebM/Opus, OGG, WAV or MP3.',415)
    ext=supported[mime]
    valid=(ext=='webm' and raw.startswith(b'\x1aE\xdf\xa3')) or (ext=='ogg' and raw.startswith(b'OggS')) or (ext=='wav' and raw[:4]==b'RIFF' and raw[8:12]==b'WAVE') or (ext=='mp3' and (raw.startswith(b'ID3') or (len(raw)>2 and raw[0]==255 and raw[1]&224==224)))
    if not valid: raise DomainError('Audio signature does not match content type.',422)
    ffmpeg=shutil.which('ffmpeg'); ffprobe=shutil.which('ffprobe')
    if not ffmpeg or not ffprobe: raise DomainError('Install FFmpeg and ffprobe to validate and decode browser audio.',503)
    with tempfile.TemporaryDirectory(prefix='smartshop-audio-') as folder:
        src=Path(folder)/('input.'+ext); dst=Path(folder)/'audio.wav'; src.write_bytes(raw)
        try:
            probe=subprocess.run([ffprobe,'-v','error','-protocol_whitelist','file,pipe','-show_streams','-show_format','-of','json',str(src)],capture_output=True,timeout=10,check=True)
            info=json.loads(probe.stdout)
            streams=info.get('streams',[])
            if len(streams)!=1 or streams[0].get('codec_type')!='audio' or streams[0].get('codec_name') not in ('opus','vorbis','mp3','pcm_s16le','pcm_s24le','pcm_f32le','pcm_u8'):
                raise DomainError('Unsupported audio codec or embedded video.',422)
            duration=info.get('format',{}).get('duration') or streams[0].get('duration')
            if duration and float(duration)>cfg.max_audio_duration_seconds: raise DomainError('Audio duration exceeds limit.',422)
            subprocess.run([ffmpeg,'-v','error','-nostdin','-protocol_whitelist','file,pipe','-i',str(src),'-t',str(cfg.max_audio_duration_seconds+1),'-vn','-ac','1','-ar','16000','-c:a','pcm_s16le',str(dst)],capture_output=True,timeout=20,check=True)
            import wave
            with wave.open(str(dst),'rb') as wav:
                seconds=wav.getnframes()/wav.getframerate()
            if not 0<seconds<=cfg.max_audio_duration_seconds: raise DomainError('Audio duration outside allowed range.',422)
            return dst.read_bytes(),'audio/wav'
        except (subprocess.SubprocessError,ValueError,OSError): raise DomainError('Audio could not be safely decoded.',422) from None

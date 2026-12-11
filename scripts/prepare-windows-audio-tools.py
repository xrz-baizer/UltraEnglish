import hashlib
import shutil
import tempfile
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile


BIN_DIR = Path(__file__).resolve().parents[1] / "assets" / "bin"
FFMPEG_DIR = "ffmpeg-9.1-essentials_build"
ARCHIVES = (
    (
        "https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.3/whisper-bin-x64.zip",
        "d824b1e37599f882b396e73f1ee0bfd5d0529f700314c48311dcbd00b803321d",
        {
            "Release/whisper-cli.exe": "whisper-cli.exe",
            "Release/whisper.dll": "whisper.dll",
            "Release/ggml.dll": "ggml.dll",
            "Release/ggml-base.dll": "ggml-base.dll",
            "Release/ggml-cpu.dll": "ggml-cpu.dll",
        },
    ),
    (
        "https://github.com/GyanD/codexffmpeg/releases/download/9.1/ffmpeg-9.1-essentials_build.zip",
        "b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd",
        {
            f"{FFMPEG_DIR}/bin/ffmpeg.exe": "ffmpeg.exe",
            f"{FFMPEG_DIR}/LICENSE": "ffmpeg-license.txt",
            f"{FFMPEG_DIR}/README.txt": "ffmpeg-build.txt",
        },
    ),
)


def download_and_extract(url, expected_digest, members, staging_dir):
    archive_path = staging_dir / "download.zip"
    digest = hashlib.sha256()
    print(f"Downloading {url}", flush=True)
    with urlopen(url, timeout=60) as response, archive_path.open("wb") as archive_file:
        for chunk in iter(lambda: response.read(1024 * 1024), b""):
            archive_file.write(chunk)
            digest.update(chunk)
    if digest.hexdigest() != expected_digest:
        raise ValueError(f"SHA-256 mismatch for {url}")

    with ZipFile(archive_path) as archive:
        for member, filename in members.items():
            with archive.open(member) as source, (staging_dir / filename).open("wb") as destination:
                shutil.copyfileobj(source, destination)
    archive_path.unlink()


def main():
    output_dir = BIN_DIR / "win32-x64"
    with tempfile.TemporaryDirectory(prefix=".windows-audio-", dir=BIN_DIR) as temp_dir:
        staging_dir = Path(temp_dir)
        for url, digest, members in ARCHIVES:
            download_and_extract(url, digest, members, staging_dir)

        output_dir.mkdir(exist_ok=True)
        for staged_file in staging_dir.iterdir():
            staged_file.replace(output_dir / staged_file.name)
    print(f"Windows x64 audio tools are ready in {output_dir}")


if __name__ == "__main__":
    main()

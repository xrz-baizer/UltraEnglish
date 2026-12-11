# whisper.cpp 本地引擎

- macOS arm64 / x64 二进制及 Metal 资源来自本仓库参考项目 `ReferenceProject/Enjoy-Ultimate/lib/whisper.cpp/`。
- Windows x64 使用 [whisper.cpp v1.8.3](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.8.3) 的 CPU 构建，保留 `whisper-cli.exe` 和随包依赖的 DLL。
- 上游：https://github.com/ggml-org/whisper.cpp
- 许可：MIT，见本目录 `LICENSE`。
- 当前使用 CPU 推理（`-ng`），支持旧系统与无 GPU 环境。通过 `-ojf` 输出包含词级 token 的 JSON 时间戳，`-ml 80 -sow` 限制过长字幕片段并按词切分。
- 从客户端目录运行 `python scripts/prepare-windows-audio-tools.py`，校验并解压 Windows 引擎到 `assets/bin/win32-x64/`。GitHub Actions 在打包前执行同一命令。
- Windows x64 资源还包含支持 `libmp3lame` 的 [Gyan FFmpeg 9.1 Essentials](https://github.com/GyanD/codexffmpeg/releases/tag/9.1)。随包的 `ffmpeg-license.txt` 和 `ffmpeg-build.txt` 包含 GPL v3 许可、构建配置及[对应源代码地址](https://github.com/FFmpeg/FFmpeg/commit/74e4393595)。
- Forge 将 Windows 工具只保留在 Windows x64 应用的 `resources/bin/win32-x64/`。Whisper 模型另行下载。Windows 上若缺少 Microsoft Visual C++ x64 运行库，需要安装[微软官方运行库](https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist)。
- Linux 需自行提供适配的引擎和 FFmpeg。更新二进制时核验架构、许可、动态库依赖、CLI 参数和真实音频转录。

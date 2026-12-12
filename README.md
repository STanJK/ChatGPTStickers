# ChatGPTStickers

原生聊天表情包低码率实验：优化模型输出 token，而不是追求纯 SVG。

- [接力文档](docs/HANDOFF.md)
- tools/webp_sticker.py：低码率 WebP 编码、质量扫描、字节预算搜索及标准 SVG 输出。
- tools/vector-sticker-kit/：早期曲线编译器，仅用于历史对照。
- stickers/：已经验证的 316 / 190 / 128 B WebP 样本与语义索引。
- extension/：后续独立开发，目前未实现。

安装：python -m pip install -r requirements.txt

    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --budget 128 --format svg

图像版权归原权利人。发布及再分发前请确认授权。

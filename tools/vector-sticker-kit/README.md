# Vector Sticker Kit (legacy)

离线调色板量化 + 曲线带编译器。Python 3.9+，安装根目录 requirements.txt。

    python tools/vector-sticker-kit/stickers.py list
    python tools/vector-sticker-kit/stickers.py build anon
    python tools/vector-sticker-kit/stickers.py get anon --preset reaction --format compact

支持 micro 18×15、inline 36×29、reaction 108×87、large 144×118 四档。get 支持 compact / svg / paths；add 可注册新的原图、语义和 tags。
当前 demo 源图是 316 B WebP 代理，并非早期 580×474 JPEG；旧 SVG 不随仓库分发。要恢复原始构建，导入旧 ZIP 中的 sources/anon.jpg，并调整 registry.json 的 source。原版 cache/ 可直接从旧 ZIP 恢复。新实验首选 tools/webp_sticker.py。

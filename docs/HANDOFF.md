# 新会话接力：ChatGPTStickers / TAGP

当前入口（2026-12-12）：先读 [根目录 SKILLS.md](../SKILLS.md)，再按需查看 [P0–P5 实验记录](EXPERIMENTS.md) 和 [注册表](../stickers/registry.json)。普通反应优先直接引用远程 WebP / Animated WebP；程序化运动采用 128 B 自包含纹理 + 支持的标准 SVG 或 Canvas。独立示例见 [examples](../examples/README.md)。

已验证：普通远程图片、动图播放、内嵌纹理旋转、45° 落体近似、实时边界反弹、碰撞 Tint，以及 Canvas 全帧清除修复本次残影。外链在 SVG/交互 HTML/Canvas 中曾失败；尊重客户端限制。不要一次加载整个库，也不要声称历史媒体成本为零。新会话先按 SKILLS 中的冒烟测试执行。

以下为早期 P0–P1 接力记录（保留原始技术信息；后续方向以上述新文档为准）：

# 新会话接力：ChatGPTStickers / TAGP

## 目标
无浏览器扩展，研究用尽量少的模型输出 token 显示自定义表情包。优先语义可辨认性、响应延迟与上下文占用，非像素保真。

## 已验证
- Unicode emoji 可放大、缩小；标准 SVG 内嵌 WebP 的图形在之前的普通聊天客户端中成功显示。
- 爱音第一张：90×74，WebP Q5，316 B。
- 第二张：42×44，Q15，190 B，以 74px 高度显示；行尾版：24×25，Q12，128 B。
- 128 B 的 Q12 文件由新 CLI 在本地逐字节复现。预算搜索 128 B 得到 Q13、PSNR 27.64 dB（相对于下采样后的 RGB 图）。
- 所有压缩样本在 stickers/ 下，registry.json 有尺寸、质量、字节数及 SHA-256。
- Base64 数据量为 4*ceil(bytes/3)，实际 token 数与模型分词器有关，不可从字节数直接确定。

## 使用
安装：python -m pip install -r requirements.txt

    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --quality 12 --format json
    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --budget 128 --format svg
    python tools/webp_sticker.py stickers/anon2/source.webp --height 74 --sample-height 44 --quality 15 --format webp -o sample.webp
    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --format sweep

优先复用已编译二进制资源，不要重新生成大型图形路径。不需要把整个仓库、图像或大型 SVG 读入模型上下文。只读取目标小 WebP，必要时进行 Base64 编码；普通 SVG 可作为文件输出。保持采样尺寸与显示尺寸独立。编码器默认合成白底、不保留 alpha；PSNR 是相对采样图而非原图。不同 Pillow/libwebp 版本可能产生不同字节。

## 历史路线与限制
早期 Vector Sticker Kit 的四档曲线编译器放在 tools/vector-sticker-kit/。完整旧缓存及原始第一张 JPEG 未上传；随旧版 ZIP 可手动导入。仓库内 legacy 默认示例使用已压缩的 316 B 图像替代高清原图，因此生成的四档不会与原始四档逐字节相同。此方案产生大量曲线，只作历史对照。
之前另有 DCT、轮廓拟合及算术编码实验，但没有保留下独立源码；不要将实验记录视为已实现的 CLI。
用户观察：长会话中出现 Working 状态时，原先成功的 SVG 显示并不稳定。因果关系与实际调度机制未验证。新会话先从短文本和 128 B 表情冒烟，不要重播长曲线路径。未验证的环境必须如实说明。
extension/ 预留给后续独立开发，不是现阶段依赖。

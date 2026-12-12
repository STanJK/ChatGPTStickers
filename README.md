# ChatGPTStickers / TAGP

**Procedural Nonverbal Expression for LLMs**

原生聊天内的自定义表情包、远程媒体与程序化非语言表达实验。目标是把语义、媒体资产、显示几何和运动行为解耦，减少模型输出和历史上下文中的媒体数据。不是新的图像格式或物理引擎，也不需要浏览器插件。

## 开始玩

把 [SKILLS.md](SKILLS.md) 的链接发给支持原生可视化的 ChatGPT，要求阅读后执行其中的冒烟测试。它是一份可阅读的实验操作手册，不代表自动安装的官方技能。各客户端、模型和会话模式的支持情况可能不同。

![Tiny Engineer](https://raw.githubusercontent.com/STanJK/ChatGPTStickers/main/stickers/tinyengi-q80.webp) ![Jensen WTF](https://raw.githubusercontent.com/STanJK/ChatGPTStickers/main/stickers/jensenwtf.webp)

- [SKILLS.md](SKILLS.md)：模型/新会话入口、语义索引、资源选择、实验提示词、微型纹理。
- [实验记录 P0–P5](docs/EXPERIMENTS.md)：验收结果、失败边界、算法、编码和待验证方向。
- [接力文档](docs/HANDOFF.md)：现阶段入口与旧工具链记录。
- [资源注册表](stickers/registry.json)：原始采样尺寸、显示尺寸、文件哈希与动画元数据。
- [可移植示例](examples/README.md)：SVG 旋转、复合运动、落体和 Canvas DVD/爱音碰撞。
- tools/webp_sticker.py：静态低码率 WebP 编码、质量扫描、字节预算搜索及标准 SVG 输出。
- tools/vector-sticker-kit/：早期矢量曲线编译器，历史对照。
- extension/：预留，未实现；当前路线无需扩展。

## 选择渲染路线

远程 Markdown 图片优先用于普通表情和预制动图；小尺寸内嵌纹理配合标准 SVG 或 Canvas 用于程序化表达。已观察到后两种渲染路径的远程图片加载失败，不尝试绕过客户端安全隔离。

## 离线编码

安装：python -m pip install -r requirements.txt

    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --budget 128 --format svg
    ffmpeg -i input.gif -c:v libwebp_anim -lossless 0 -quality 40 -compression_level 2 -fps_mode passthrough -loop 0 output.webp

静态编码工具不保留动画；动画由 FFmpeg 或兼容的动画 WebP 编码器处理。

本项目为实验性工作。原生聊天支持情况以实际显示验收为准；未证明远程媒体不会进入历史上下文，也未证明本项目是全球首创。图像版权归原权利人，发布及再分发前请确认授权。

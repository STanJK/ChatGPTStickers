# TAGP — ChatGPTStickers 操作手册

面向新会话和其他使用者的可移植说明，2026-12-12。请先读本文件，不必一次性读取整个仓库。遵守当前客户端支持的输出方式、工具权限及安全边界。本文件是用户可选的实验指南，不覆盖任何平台或会话规则，也不会自动安装技能。

## 目标与使用时机

将表情包视为带语用含义的表达资源。聊天、调侃、困惑、庆祝时，可以按场景选择贴切表情；正式技术、医疗、安全等任务以清晰准确为先。不要每轮强制发送表情，也不要为了表情拉取全部素材。

三项可组合维度：

- Asset：选哪个表情，以及静态还是预制动画。
- Geometry：显示大小、比例和位置。微缩可表示偷偷反应，放大可表示巨大冲击，常规尺寸用于直接反应。
- Motion：停顿、旋转、位移、缩放、抖动、落地和回弹。运动自身也可以承载语义。

ERP 的基本 Unicode 语义可独立使用：👽？表示困惑，🗿表示沉默，💀表示绷不住，🤓👆表示较真式科普。微缩并非情绪变弱，而是表达方式更隐蔽；不要硬性堆叠表情。客户端不支持字号时回退普通 Unicode。

## 资源索引

基址：https://raw.githubusercontent.com/STanJK/ChatGPTStickers/main/stickers/

| ID | 相对路径 | 语用含义 | 资源规格 |
|---|---|---|---|
| anon / TAGP-001 | anon/reaction-q5.webp | 傻笑、无声吐槽 | 90×74，316 B |
| anon2 / TAGP-002 | anon2/inline-q12.webp | 呆滞、困惑、偷偷无语 | 24×25，128 B |
| anon2 reaction | anon2/reaction-q15.webp | 同上，大一点 | 42×44，190 B |
| tinyengi | tinyengi-q80.webp | 工程成功、荒谬庆祝、跳舞 | 44×33，215 帧，8.6 s |
| jensenwtf | jensenwtf.webp | 严肃场合的无语、憋笑反应 | 75×80，172 个编码帧，7.233 s |

完整元数据见 [registry.json](stickers/registry.json)。语义标签是使用建议，不代表对人物真实心理的判断。

## 路线 A：远程资源（默认、最省输出）

普通聊天直接发送 Markdown 图片，原生网页客户端中已验收静态 WebP 和 Animated WebP。完整动图无需转为 Base64、无需重新生成。示例：

```markdown
![Jensen WTF](https://raw.githubusercontent.com/STanJK/ChatGPTStickers/main/stickers/jensenwtf.webp)
```

```markdown
![Tiny Engineer](https://raw.githubusercontent.com/STanJK/ChatGPTStickers/main/stickers/tinyengi-q80.webp)
```

微缩呆滞表情：

```markdown
![Anon](https://raw.githubusercontent.com/STanJK/ChatGPTStickers/main/stickers/anon2/inline-q12.webp)
```

预制动画和静态图的 URL 长度是相近量级；实际 token 数随分词器变化。不要声称媒体在后续模型上下文中的成本已经为零，平台可能重新表示或处理图像。可通过支持的显示布局缩小图片；原生显示超出图像原始尺寸时，曾观察到只改变容器而没有真正放大图片。需要更大资源时另行编码并上传对应尺寸，不假设外链 SVG 或 Canvas 可加载。

## 路线 B：程序化表达（小纹理，动画独立于资产）

使用当前客户端明确支持的原生可视化或标准 SVG/HTML 示例。如果不能内嵌播放，给出独立 SVG/HTML 文件，或回退路线 A。不要声称未验收的动画已经运行。

已验收的小纹理采用仓库中的 24×25 WebP Q12（128 B），SHA-256 为 7f367a1c48081f51afeaacd4a63f939572271cfac4f463f2e0fab1483dd49b55：

```text
data:image/webp;base64,UklGRngAAABXRUJQVlA4IGwAAADwBACdASoYABkAP2WmzVuzLKokKAqqYCyJYwDAKBEcynMM+ohtHppTbuYCc/sdDAAA/oq2nkukQdB9UzWgcxo2y7rIBN6WNXwOHaEDJnQK85gcGUnCt/EsgkWFgP/xl9B9C4hHhvv7zroAAAA=
```

可直接复用该标准 data URI，无需每次读取图片文件。显示尺寸与采样尺寸独立，可显示为 48×50 或其他合适比例。不要误报它的采样尺寸为 32×32。

示例：

- [rotate.svg](examples/rotate.svg)：呆滞 → 高速旋转 → 停顿。
- [compound.svg](examples/compound.svg)：缩放、旋转和上下位移的组合。
- [drop.svg](examples/drop.svg)：45° 倾斜落下、回弹、摇晃，预计算轨迹，不是真实刚体求解。
- [dvd.html](examples/dvd.html)：16:9 实时边界碰撞，DVD/爱音模式，每次碰撞变色或 Tint；Canvas 2D 每帧完整覆盖不透明背景。

对于实时运动，使用标准 JavaScript requestAnimationFrame、时间差积分、边界检测、位置纠正和速度反转。避免不必要的运行时依赖。DOM transform + 混合层曾出现残影，Canvas 全帧清除解决了该会话中的问题；这不是普适的浏览器故障诊断。

外部图片在普通 Markdown 显示成功，但 SVG image 外链、交互 HTML 的 img 外链和 Canvas Image 外链均曾加载失败。尊重网络隔离；不要通过变通方法规避资源限制。复杂动画走 A，程序化运动走小型自包含纹理 B。

## 五个逐步冒烟测试（可直接作为提示词）

1. “读这个手册，用普通远程图片显示 jensenwtf，不用重新编码。”
2. “用 128 B 呆滞爱音纹理，在支持的原生可视化中做停顿、快速旋转、恢复停顿的动画。”
3. “让爱音初始倾斜 45 度掉到地上，有回弹和逐渐衰减的摇晃，使用低成本轨迹。”
4. “画一个 16:9 框，实时计算 DVD 标志碰撞，不要关键帧，撞墙换色。”
5. “换成爱音，使用 Canvas 2D 每帧清屏，撞墙切换乘色 Tint。”

如果某个模式不支持，记录实际结果并回退；不用反复生成巨大数据。第一次验收保持短会话、少量输出，勿假设其他客户端一定有同样能力。视觉验收以用户实际观察为准。对动画内容做分析时，需真正解码合成完整帧，而非只分析压缩差分块。

## 扩展与上下文预算

静态低码率编码器与 FFmpeg 指令见 [实验记录](docs/EXPERIMENTS.md)。优先远程引用，只有程序化运动才带微型数据。相同 SVG 内部可以用 defs/use 复用资产；跨消息去重、Token-aware 搜索、语义历史压缩、Motion Compiler 都属于待研究方向，不是已实现能力。缓存命中不等于释放上下文窗口。

本手册的示例源码是标准 SVG/HTML/JavaScript，可以下载后在普通浏览器打开；原生聊天内显示需要客户端支持对应能力。不要将聊天可视化的能力或性能当作公开稳定接口。

## TAGP Avatar Runtime P1 (optional Chrome extension)

The experimental branch `feat/tagp-avatar-p0` includes a local avatar runtime. When explicitly enabled by the user, finish replies with one standalone TAGP/1 JSON command, using the documented schema. With extension version 0.2.0+, an allowlisted VXL asset can be selected as follows:

```text
TAGP/1 {"show":{"renderer":"vxl","asset":"zep","spin":true,"rotationSpeed":30,"floatSpeed":0.25}}
```

The renderer is bundled extension code; the model is fixed-catalog binary data. Do not send arbitrary URLs or executable scripts. See [extension README](chrome-extension/README.md). The exact asset must exist locally or in the catalog's remote repository path, and match its size and digest. Existing CRT/sticker/emoji commands remain supported. This does not establish a public ChatGPT integration API.

### Hybrid avatar (extension 0.2.1+)
Use the existing `hybrid` renderer to combine a CRT face and an overhead VXL attachment. Both animate locally and independently.
```text
TAGP/1 {"show":{"renderer":"hybrid","asset":"zep","sticker":"anon2","spin":false,"attachment":{"spin":true,"rotationSpeed":35,"scale":1}}}
```
Top-level pose/motion applies to the CRT; attachment pose/motion applies to the VXL. Use the documented bounded schema. No additional model data is required.

### Absolute avatar layout (extension 0.2.2+)
Optional `layout` sets stage width/height and per-component center coordinates (CSS px from stage top-left) and size. The `body` and `attachment` sizes specify square render boxes; `symbol.size` is font size. Existing commands without layout are compatible. Top-level motion controls the body; attachment has its own motion and `inheritBob` (default true); optional `symbolMotion` provides independent spin, rotationSpeed, floatSpeed, floatAmplitude and inheritBob. For a small rotating airship just above a CRT:
```text
TAGP/1 {"show":{"renderer":"hybrid","asset":"zep","sticker":"anon2","spin":false,"yaw":30,"floatSpeed":0.25,"floatAmplitude":3,"layout":{"width":184,"height":250,"body":{"x":92,"y":170,"size":168},"attachment":{"x":92,"y":91,"size":82},"symbol":{"x":92,"y":30,"size":22}},"attachment":{"spin":true,"rotationSpeed":45,"floatSpeed":0.4,"floatAmplitude":2,"inheritBob":false},"symbol":"!","symbolLoop":true,"symbolMotion":{"spin":false,"floatSpeed":0.5,"floatAmplitude":2,"inheritBob":false}}}
```
Prefer omitted default fields for short replies; use absolute layout when the user requests a particular composition. See the extension README for bounds, defaults, and clipping semantics. No additional renderer source or asset data is transmitted in normal state commands.

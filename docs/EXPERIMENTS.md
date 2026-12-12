# TAGP 实验记录：从低码率纹理到程序化表达

日期：2026-12-12。此记录基于该次会话实际观察、仓库文件和既有工具说明。P0–P5 是研究阶段编号，不代表正式发行版本。以下“通过”表示会话中的相应测试得到用户确认，并不保证所有浏览器、模型、账户或模式可用。新整理的独立示例是可移植复现代码，不声称已经在每个客户端重跑。

## 1. 研究时间线

| 阶段 | 方向 | 证据与结果 |
|---|---|---|
| ERP | Unicode 情绪、字号和复合表情 | 用户确认微缩及组合布局可表达不同语用 |
| P0 | 纯矢量曲线重建 | 早期图像显示，输出路径很大；遗留编译器保留 |
| P1 | WebP 极限压缩 | 316 B、190 B、128 B 三个真实文件；内嵌纹理显示 |
| P2 | SVG 声明式运动 | 旋转、缩放、位移及内嵌 Animated WebP 播放得到用户确认 |
| P3 | 远程资产引用 | 普通 Markdown 静态 WebP、Tiny Engineer、Jensen 动图显示；Tiny Engineer 播放确认 |
| P4 | 程序化运动近似 | 45° 落体、回弹及旋转轨迹得到用户确认 |
| P5 | 实时状态、Canvas 2D | DVD 反弹、爱音碰撞 Tint；DOM 合成残影，Canvas 全帧清除版本确认通过 |

起点是 Emoji 的表达方式而不是应用开发。研究目标逐渐转为 LLM 的程序化非语言表达（Procedural Nonverbal Expression for LLMs）。SVG/Canvas、动画编码、碰撞检测均为既有技术；创新假设在于组合及表达协议。未做系统性的首创性检索，不作首创声明。

## 2. 资产与媒体验证

以源码提交 `2f5456a2a6c71f4564a3db523ed9a48b74204845` 的二进制重新核对：

| 路径 | 采样 | Bytes | 备注 |
|---|---|---:|---|
| stickers/anon/reaction-q5.webp | 90×74 | 316 | Q5 |
| stickers/anon2/reaction-q15.webp | 42×44 | 190 | Q15，曾按 74px 高显示 |
| stickers/anon2/inline-q12.webp | 24×25 | 128 | Q12，可移植程序化示例纹理 |
| stickers/tinyengi.gif | 44×33 | 124481 | 215 帧，源 GIF |
| stickers/tinyengi-q80.webp | 44×33 | 83962 | Q80，215×40ms，8600ms，loop=0 |
| stickers/jensenwtf.webp | 75×80 | 44054 | Q40（用户转换设置），172 个 ANMF，7233ms，loop=0 |

动画元数据由读取 RIFF/VP8X/ANIM/ANMF 结构重新确认；loop=0 表示无限循环。编码帧可以是局部区域及不等时长，不能把它们误作等时完整帧。Jensen 的帧时长分布：33ms×88、34ms×47、66ms×12、67ms×18、100ms×6、133ms×1。此前对 Jensen 的视觉检查只有首帧与局部差分块，不是完整合成序列。

Tiny Engineer 的最终文件以 83962 B 为准；较早的不同编码器候选大小不作为最终产物。曾出现 32×32、128 B 的对话显示实验，但该编码版本不在当前注册表中；可复现示例使用已验证哈希的 24×25 样本。

## 3. 客户端验收矩阵

| 路径/功能 | 结果 |
|---|---|
| 普通 Markdown 远程 WebP | PASS |
| 普通 Markdown 远程 Animated WebP | PASS（Tiny Engineer 用户确认播放；Jensen 显示） |
| 普通 Markdown 远程 SVG | INCONCLUSIVE（黑色图标可能与背景重合） |
| SVG 内嵌 data URI WebP | PASS |
| SVG 内嵌 data URI Animated WebP | PASS（小型测试） |
| SVG 内部远程 WebP / SVG | FAIL（破图） |
| 普通远程图片外层容器缩小/滑块 | PASS（用户报告 A/B/D）；超出原始尺寸未能实际放大 |
| HTML 交互区域 img 远程纹理 | FAIL（占位符仍能执行几何动画） |
| Canvas 2D 远程 Image | FAIL（onerror；普通远程图片对照显示） |
| DOM transform + multiply Tint | PARTIAL（运动与染色成功，有残影） |
| Canvas 2D 自包含纹理 + 全帧覆盖 | PASS（用户确认无该残影） |

具体失败原因可能涉及渲染上下文的网络限制、资源策略等，未验证具体机制。不能据此断言某项平台安全策略，也不尝试绕过。长会话/工作模式曾有显示不稳定观察，因果未验证。

## 4. 算法与复现

### 声明式动画

[rotate.svg](../examples/rotate.svg) 使用停顿、快速旋转和再次停顿；[compound.svg](../examples/compound.svg) 将不同变换放在嵌套坐标系。图像字节只存一次，运动由标准 SVG 插值。未验证跨消息资源引用；同一标准 SVG 文档中的 defs/use 可用于局部复用，但这次未专门验收该项。

### P4 低成本落体

[drop.svg](../examples/drop.svg) 保存此前的 21 个平移和旋转关键帧，使用近似抛物线和人为衰减。自由落体可用 y=y0+vy*t+0.5*g*t²，空中角度用 theta=theta0+omega*t；反弹时可以缩小速度、摆幅。方形半边长 r 旋转后竖直包围盒半径为 r*(abs(sin(theta))+abs(cos(theta)))，可作为避免明显穿地的约束。该历史轨迹不是严格接触求解，也不保证每个插值时刻完全无穿透。

### P5 运行时碰撞

[examples/dvd.html](../examples/dvd.html) 是不依赖外部网络的 Canvas 2D 示例。状态为 x,y,vx,vy；每次 requestAnimationFrame 按秒计算 dt，积分位置，检测屏幕边界，越界镜像修正及反转速度。双轴同时碰撞时各自反转。限制 dt，防止后台恢复时单次跨越多个边界；这不是精确的连续碰撞求解器。

碰撞后选择一个预设色彩，DVD 文字换色，爱音使用 multiply Tint。每帧先以 source-over 覆盖整个 800×450 的不透明画布再绘制 Sprite，避免沿路径留下历史内容。DOM transform 版本曾产生类似三角形路径的残影，但未证明是具体显存缓冲区错误。

## 5. 编码方法

静态 WebP：

    python -m pip install -r requirements.txt
    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --quality 12 --format json
    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --budget 128 --format svg
    python tools/webp_sticker.py stickers/anon2/source.webp --height 74 --sample-height 44 --quality 15 --format webp -o sample.webp
    python tools/webp_sticker.py stickers/anon2/source.webp --height 25 --format sweep

Pillow 工具仅处理静态图，默认白底合成、PSNR 相对下采样 RGB。不同 libwebp/Pillow 版本可能产生不同字节。

动画转换（PowerShell 或常规 shell）：

    ffmpeg -i "input.gif" -c:v libwebp_anim -lossless 0 -quality 40 -compression_level 2 -fps_mode passthrough -loop 0 "output.webp"

缩小到高度 80，保持宽高比：

    ffmpeg -i "input.gif" -vf "scale=-1:80:flags=lanczos,showinfo" -c:v libwebp_anim -lossless 0 -quality 40 -compression_level 2 -fps_mode passthrough -loop 0 "output.webp"

Tiny Engineer 实际交付命令使用 libwebp_anim、quality 80、lossless 0、loop 0。动画编码器可能在 Flush 后才返回整个编码输出；出现 frame=0/size=0 不一定代表死锁。showinfo 观察输入帧，降低 compression_level 可降低编码努力。核对 CPU 活动及输出文件完整性，避免把未结束的编码当成结果。保持时间戳不等于编码帧数量必然不变。

用 Pillow 验证完整画布：

    from PIL import Image, ImageSequence
    im = Image.open("output.webp")
    print(im.size, im.n_frames, im.info.get("loop"))
    total = 0
    for frame in ImageSequence.Iterator(im):
        rgba = frame.convert("RGBA")
        total += frame.info.get("duration", 0)
    print(total)

不同库对时间戳/时长表示可能不同，重要场景同时检查容器结构。抽帧应使用完整画布而不是直接把 ANMF 局部块当作完整帧。

## 6. Token / Context 边界

- Base64 长度 = 4*ceil(bytes/3)，128 B 对应 172 个 Base64 字符；输出 Token 不是字节数。
- P0 的复杂矢量路径可能很长，P1/P2 的微型纹理较短，P3 的输出主要由 URL 组成。以前的千/百/数十 token 仅为量级估计，未用目标 tokenizer 实测。
- URL 让输出长度与媒体体积解耦，但媒体可能被客户端获取并重新表示给模型；历史上下文实际成本未测。
- Prefix Cache 命中可降低部分重复 prefill 计算，不能缩短已经存在的上下文；不能保证固定表情词库一定命中。
- 未实现：Token-aware 编码搜索、跨消息资源去重、历史媒体转语义引用、短域名/CDN、Motion Compiler、多刚体碰撞、外部自包含 SVG 兼容性验证。
- 可研究：不同采样尺寸/编码参数与 tokenizer 的联合搜索；不同 motion 参数表达不同情绪；在支持的运行环境内进行本地、自包含多 Sprite 交互。

原始 DCT、轮廓拟合、算术编码实验没有保留独立源码；早期 Vector Sticker Kit 只能作为历史对照。所有原始素材和现有编译器保持不变。

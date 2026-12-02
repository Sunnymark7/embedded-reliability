---
name: embedded-reliability
description: 嵌入式固件和驱动的设计、实现、审阅、排障或移植时使用。适用于各系列 MCU 裸机/RTOS、嵌入式 Linux 和混合 C/C++ 工程。按目标芯片与项目证据设计应用层、中间层、驱动层及外设响应、IRQ/DMA、采集和低功耗，也处理回归测试、固件升级以及发布溯源。普通功能开发也适用；纯 Web UI、桌面业务与单纯选型不触发。
metadata:
  version: "2.3.0"
license: MIT
---

# 嵌入式可靠开发

中文说明，保留代码标识符。先做任务所需的最简单正确实现，保持易读、可维护；采用 [适度设计](references/proportionate-design.md)，领域清单只在本次涉及的风险上适用。

## 开始与执行

1. 判断设计、只读审阅或授权实施；明确任务直接处理，不先弹菜单。审阅不自动改代码，实施不扩大到刷写、设备执行或无关重构。
2. 复用已有上下文、适用 AGENTS、同类模块和构建。单纯命名/注释/等价局部整理不做完整硬件调查。需要确定新目标或硬件行为时，在工程 cwd 运行一次 `node "<skill-base-dir>/scripts/context.mjs" --target <path>`（无目标可省略参数）。Node 不可用则人工核验，不安装依赖。
3. 区分 Linux 内核、Linux 用户态、MCU 裸机/RTOS、可移植核心和 C++ 组件。context 提供线索，实际型号、硬件修订与构建以项目证据为准。只有影响当前改变的未知项才提问；暂停依赖部分，继续独立工作。
4. 一批行为编辑前读一次 [可靠性底线](references/reliability-floor.md)，按下表只加载相关参考；目标/上下文/约束变化才重读。接口契约可写在头文件，不要求每个 helper 新建文档。
5. 实现保持直接控制流、清晰命名和完整的错误路径。复用内部契约，把校验、同步和资源清理放在实际边界。按 [适度设计](references/proportionate-design.md) 取舍额外重试、冗余和封装，在已有授权范围内直接实现和验证。
6. 跑项目已有且与本次相关的检查。功能变更经 Bash/MCP 或未确认 hook 反馈时，结束前对实际改动文件手动 `detect` 一次；纯注释/格式无须强制检测。真实失败需修复回归，不因一次检查上限跳过；不为绿灯重写无关代码。

## 意图路由与参考

`init/design/build/audit/harden/port/verify/detect/doctor/hooks` 是自然语言参数，不是独立注册的斜杠命令。仅输入技能名时可简短列选项；已有明确任务按意图进入对应流程。

| 工作 | 按需加载 |
| --- | --- |
| 流程、权限、交付，init/design/build/audit/harden | [工作流程](references/workflows.md)、[AI 协作](references/ai-workflow.md) |
| 按复杂度选择裸机、RTOS 或 Linux，应用/中间/驱动分层与外设实例 | [平台与架构](references/profiles-and-architecture.md) |
| 外设响应级别、硬件触发、IRQ/DMA、FIFO、休眠与功耗 A/B | [外设事件与低功耗](references/peripheral-event-design.md) |
| 多传感器＋BLE 的完整示例 | [头环 V1.0.12 案例](references/cases/headband-v1.0.12.md) |
| MCU 新驱动/硬件改变/port | [型号审查入口](references/mcu-families.md) → 命中系列；[MCU 与恢复](references/mcu-drivers-and-recovery.md) |
| Linux 驱动/MMIO/DMA/UAPI/PM | [Linux 驱动](references/linux-drivers.md) |
| 分配/指针/整数/结构体/union/位域/ABI | [内存与类型](references/memory-and-types.md) |
| IRQ/任务/锁/取消/实时 | [并发与时序](references/concurrency-and-time.md) |
| 模拟链/ADC/DAC/IIO | [模拟采集](references/analog-signals.md) |
| UART/I²C/SPI/CAN/网络/解析 | [数字通信](references/digital-communications.md) |
| 命名、注释、排版、C/C++ | [代码书写](references/code-style.md) |
| 验收分层、兼容性、故障与台架验证 | [验证参考](references/verification.md) |
| 按实际配置回归、性能功耗预算、OTA 与交付 | [构建与固件交付](references/build-release-and-validation.md) |
| detect/doctor/hooks | [自动化与约束](references/automation.md) |
| 制定规范或核对条款来源 | [标准综合与来源](references/standards-and-sources.md) |

## 代码分层与外设响应

- 应用层负责产品流程与跨设备调度，中间层负责采集服务、数据策略和协议，驱动层负责芯片与总线机制，BSP 定义板级硬件绑定。按相同职责映射已有 OS/SDK 结构。依赖从上到下，向上通知通过接口绑定。小工程可用文件或模块边界表达职责。
- 先记录事件源、最坏速率、服务截止期、数据能否合并和允许的丢失策略，再选择有界轮询、IRQ 通知、硬件触发、DMA 批搬运和前台处理。
- 沿信号链核对事件路由、时钟、电源域、DMA 请求、总线、目标内存及完成通知。验证时分别报告可用低功耗模式、实际驻留、端到端时延和整机电流。

## 能力与证据边界

- 寄存器、清中断方式、DMA 可达性、cache/安全域、API 签名来自目标手册/errata/同版本源码，不凭相似型号猜测；不必为无关局部改动补齐全部硬件参数。
- `volatile` 不代替同步，CPU 原子/锁不代替 DMA 缓存维护；异步对象在最后访问结束后释放。跨外部边界显式编解码，不导出 padding、原生指针或未经约定的 enum 布局。
- 遵循目标 kernel/SDK/仓库风格，不向内核塞 libc/STL，不全树改格式，不因泛化建议改供应商/生成代码。
- context 不执行构建、不解释全部条件编译；JSON 声明与编译定义可冲突。detect 是词法线索，不能证明无 UAF/竞态；现有语义分析器按 [验证参考](references/verification.md) 使用。
- 内部规则 ID 不是 MISRA 条款。本技能/宿主测试不等于全型号适配、硬件验收或正式符合性。审阅定位真实路径，推断标为推断。

交付说明行为变化、实际执行证据、未执行项目及原因。固件候选包记录目标、构建配置、源码和镜像哈希。状态区分通过/失败/未执行/不适用；小任务简短报告，不强制填写整个清单。

## 可复用材料

- [embedded-profile.json](assets/embedded-profile.json)：可选的唯一机器配置；按组件声明 profile/part/版本，缺失不阻塞已知任务。格式见自动化参考。
- [EMBEDDED 模板](assets/EMBEDDED.md)、[模块契约](assets/module-contract.md)：只在确有持久记录需要时使用。
- [AGENTS 片段](assets/AGENTS.embedded.md)：用户要求建立项目规范时合并，保留原内容；[偏离记录](assets/deviation-record.md)仅用于真实项目规则偏离，不记录每个正常简化。
- [编解码头文件](assets/examples/frame_codec.h)、[实现](assets/examples/frame_codec.c)、[测试](assets/examples/test_frame_codec.c)和[验证命令](references/verification.md#示例包的验证)：8-bit byte 的教学示例，不含完整设备协议。

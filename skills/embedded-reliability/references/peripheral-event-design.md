# 外设事件、DMA 与低功耗设计

用于选择外设响应级别、改变采样路径或评估芯片卸载能力。按本次风险查证。模块分工见 [平台与架构](profiles-and-architecture.md)，异步对象与缓存约束见 [并发与时序](concurrency-and-time.md) 和 [MCU 驱动](mcu-drivers-and-recovery.md)。

## 先定响应级别，再选执行机制

为每条路径记录事件源及脉宽/极性、最大突发与最短间隔、覆盖或 FIFO 溢出前的截止期、丢失后果、数据能否合并，以及时间戳应取在哪一端。用需求和数据手册给出边界。下表是分配服务优先级的起点，NVIC 或 RTOS 的数值优先级仍要按目标配置。

| 响应级别 | 典型外设或事件 | 处理策略 |
| --- | --- | --- |
| 硬截止期，每次事件都有效 | PWM/ADC 精确触发、无采样 FIFO 的数据就绪 | 有可验证路由时由定时器、事件矩阵或 DMA 请求执行。否则由短 ISR 或有界高优先级处理启动传输，保留逐次事件证据 |
| 有 FIFO 或可短暂积压 | IMU FIFO、连续 UART 接收、成批 ADC | 水位 IRQ、环形/双缓冲 DMA 或借已有唤醒排空。按 FIFO 深度和峰值输入速率给出最长服务间隔，明确溢出计数 |
| 延迟有上限，可取最新值 | 姿态、状态显示、部分遥测 | 合并到最新值，记录替换和过期。命令、事务完成和时间序列各自确定可靠顺序，不能混用最新值语义 |
| 低频、可延后 | 电量、部分按键、LED 演示灯、温度 | 优先既有唤醒、低频定时器或 PWM，按抖动和最长响应时间选择。短小低频事务可用有界轮询 |

**处理上下文。** 硬件层负责能直接表达的触发、捕获、波形、请求和搬运。ISR 按手册确认和清除中断源，记录时间/计数或交接状态，执行确实需要在该上下文完成的短操作。解码、组包、复杂策略及可阻塞操作放在前台、线程或合适的工作队列。逐帧事件用计数、队列或硬件 FIFO，单标志只适用于可合并的通知，或已证明不会重叠且能检测溢出的路径。Zephyr 已排队的同一个 work item 可以合并提交；FreeRTOS 的 ISR API 受具体 port 的中断优先级约束。 [Zephyr ISR](https://docs.zephyrproject.org/latest/kernel/services/interrupts.html) · [Zephyr Workqueue](https://docs.zephyrproject.org/latest/kernel/services/threads/workqueue.html) · [FreeRTOS Cortex-M 移植](https://freertos.org/Documentation/02-Kernel/03-Supported-devices/04-Demos/ARM-Cortex/RTOS-Cortex-M3-M4)

**优先级核算。** 从最坏的 `唤醒/时钟恢复 + IRQ 等待 + 调度等待 + 总线等待 + 传输 + 完成处理` 算到数据必须可用的时间，包含高优先级干扰、关中断区间和无线事件。共享总线的长事务应分块或受仲裁预算约束。只有具备方向和可用性证据时才使用硬件时间捕获来降低时间戳抖动。板上对照事件脚、片选/时钟和处理标记，必要时同时施加最高采样或通信负载。

## 发掘芯片能力时沿完整路径查证

按 `事件源 → 触发路由 → 控制器 → DMA/请求线 → 存储域 → 完成/错误 → 消费者` 核对每一段。用确切 part、封装、硅修订、板图、参考手册、errata、SDK 实现、编译定义和 link map。写清触发沿、同步/异步、丢触发与清/重装顺序，最深可用能量模式、时钟源与启动延迟，IRQ/通道/定时器/引脚冲突，以及无线栈或其他核预留资源。片上外设在低功耗状态可用时，仍要核对整个链路和外接器件供电。

| 能力例子 | 可查证的方向 |
| --- | --- |
| Silicon Labs EFR32xG22 | PRS 互联、LETIMER 低频触发、IADC/LDMA 硬件采集、USART 所需高速时钟、GPIO 唤醒与电源域。 [xG22 参考手册](https://www.silabs.com/documents/public/reference-manuals/efr32xg22-rm.pdf) · [Silicon Labs IADC/PRS/LDMA 实验](https://docs.silabs.com/bluetooth/5.0/bluetooth-lab-manuals/develop-power-optimized-ble-design-featuring-prs-adc-ldma) |
| STM32 | 定时器外部触发配合 ADC/SPI/DMA，适用型号可查 DMAMUX 的同步/请求生成。具体请求映射、内存域和 Stop 可用性回到目标手册。 [ST AN5224](https://www.st.com/resource/en/application_note/an5224-introduction-to-dmamux-for-stm32-mcus-stmicroelectronics.pdf) |
| Nordic nRF | 查 PPI/DPPI 能否将事件接到对应任务，再核对 EasyDMA 的地址范围、实例和内核归属。 [nRF52840 产品规范](https://docs.nordicsemi.com/r/bundle/ps_nrf52840) · [nRF5340 DPPI](https://docs.nordicsemi.com/r/bundle/ps_nrf5340/page/dppi.html) |
| RP2040 | 查 PIO、DREQ 节拍、DMA 链与环绕；用具体 stepping 勘误核对停止/中止。 [RP2040 手册 DMA/PIO 章节](https://rptl.io/rp2040-datasheet) |

其他 MCU 用同一方法寻找定时器事件、输入捕获、自动片选、外设 FIFO、DMA 链、低功耗计时器、DSP 或传感器内建算法。没有 DMA 时也可用 FIFO 水位/中断分担工作。芯片算法需核算原始信号可见性、精度、标定、溢出和验证成本，保留任务要求的数据出口。

## DMA 与批处理取舍

- 比较任务实际包长下的轮询、IRQ 和 DMA。测建立事务、总线忙、搬运、回调、缓存维护、唤醒次数和高速时钟驻留。短事务可能适合 IRQ，长流量再考虑 DMA。全双工 SPI 核对 TX 生成时钟、RX 接收、片选、最后一位真正发完，以及 DMA 完成与串行控制器空闲的差异。
- 分开**逐次从器件取样**、**内存中累计后通知 CPU**、**多样本一次读器件 FIFO**、**无线组包**。分别核对数据在何处保留、硬件能否自行重装和最大批时延。均匀采样率 `f`、每批 `N` 个时，单纯等待凑包给首样增加约 `(N−1)/f` 的时延，另加读取/调度/传输等待。
- 单次缓冲适合稀疏读写，双缓冲适合一块搬运一块处理，环形/描述符链适合连续流。按吞吐选用，明确填充、为 DMA 所有、完成可读、归还几个阶段。检查 DMA 可达段、宽度/对齐、cache line、屏障及描述符寿命。持续流核对写位置回绕、半满/全满中断、消费者滞后和失帧后的边界。
- 停止先阻止新触发，再按 SDK/勘误中止或排空在途传输，确认硬件不再引用 buffer 后才回收；成功、超时、失败和取消都归还资源。共享总线错误后按器件语义判断能否重试，避免将已经读走的 FIFO 片段当成同一帧重读。 [ST AN4839 缓存示例](https://www.st.com/resource/en/application_note/an4839-level-1-cache-on-stm32f7-series-and-stm32h7-series-stmicroelectronics.pdf)

## 电源状态与对照验证

1. 以开机、连接待机、各采集组合、发送、停采和断连绘制短时序。每个关键段注明外设状态、唤醒源、CPU 是否执行、最低允许休眠、时钟域和电源约束所有者。系统休眠与外设休眠分别确认。对需要高速时钟的事务成对申请/释放约束，覆盖错误和取消路径。 [Silicon Labs Power Manager](https://docs.silabs.com/gecko-platform/latest/platform-service-power-manager-overview/) · [Zephyr Device Runtime PM](https://docs.zephyrproject.org/latest/services/pm/device_runtime.html)
2. 展开因果链再做 A/B。先比较空闲、只采不发、采集加发送，再按需拆单个传感器、指示灯、采样路径或无线参数。保持同板、测点、供电、采样、连接参数/PHY、灯效和窗口边界可对照。若改变硬件/协议栈，记录新的构建、实际资源占用与工作条件。
3. 同步记录电流/电压、驻留比例与计数口径、唤醒频率、丢样分层计数、首包、延迟尾部及测量窗口。采集质量有要求时同时测有效率、噪声或时钟抖动。用接近真实负载的长窗、启停、拥塞和恢复验证峰值。把 SDK 支持、编译已实现、实板已进入、整机确实节电分别陈述。整机 A/B 的差值只在相同负载和供电条件下解释，注意唤醒和时钟共用导致各段差值不必相加。

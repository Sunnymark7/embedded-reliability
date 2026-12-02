# 头环 V1.0.12 的固件组织与优化

案例基于固件标签 `headband-v1.0.12`，目标 EFR32BG22C224F512GM32、Gecko SDK 4.5.0，外设 ADS1299 和 ICM-20948。此时序对应发布包的 `--wake-power-test --ads-prs-wake` 构建配置。其他芯片沿用 [组织约束](../profiles-and-architecture.md) 和 [响应选择方法](../peripheral-event-design.md)。引脚、能量模式、采样频率和缓冲参数以各工程证据为准。 [发布说明与时序图](https://github.com/Sunnymark7/Yswheel/tree/headband-v1.0.12/headband-firmware)

## 用层来隔离变化

| 层 | 实际职责 |
| --- | --- |
| 应用层 `app/app.c` | 统一调度 BLE、启停、OTA、首次 IMU 加载及与 ADS 的共享唤醒。发布原有 GATT 通知 |
| 中间层 `middleware/` | `eeg_stream` 将原始 ADS 帧处理成旧线格式，`eeg_queue` 持有有界待发数据，`led_indicator` 管灯效时序 |
| 驱动层 `drivers/` | `afe.c` 和 `eeg_capture.c` 实现 ADS 状态、DRDY、SPI/LDMA、原始帧与异常。IMU 设备上下文绑定 I²C 读写，`board_i2c.c` 负责控制器传输、超时与恢复 |
| 板级与配置 | `board.c`、引脚与生成配置绑定 PC0 LED、PA0 DRDY、供电和总线实例。SDK 电源管理器协调休眠 |

ADS 通过 `afe_callbacks_t` 交付数据，由应用绑定采集回调。发布版使用板级单实例，应用仍集中管理多项调度。可提取的办法是把状态和资源放回各自的所有者，继续沿应用入口编排跨外设事件。当中断或总线机制变化时，保持 BLE UUID、控制命令、EEG 181 字节和 IMU 13 字节契约。 [固件源码](https://github.com/Sunnymark7/Yswheel/tree/headband-v1.0.12/headband-firmware/eeg_ads)

## 响应级别与节能选择

| 路径 | 发布版行为 | 可迁移的设计经验 |
| --- | --- | --- |
| ADS1299 逐帧采集 | 250 SPS、约 4 ms 一帧。DRDY 经异步 PRS0 启动 LETIMER0，下溢唤醒 BG22。CPU 在 EM0 发起 SPI，USART1＋LDMA 搬 27 B，传输期间可睡 EM1，校验/组包后可回 EM2 | 先接近采样时限，再比较每帧唤醒和连续保留时钟的代价。SPI 2 MHz 纯位传输约 108 µs，实板端到端时延还含唤醒、调度与片选 |
| EEG 五帧与 BLE | 每帧及时读入 MCU，五帧组成 181 B，约 20 ms 出一包。EEG 按序排队，设备侧记录队列丢弃。BLE 按独立连接事件发送 | 区分器件样本覆盖、RAM 批处理和链路积压。无历史采样 FIFO 的 ADS1299 若跳过四次读取，不能从下一次 DRDY 补取旧帧 |
| IMU FIFO | 六轴 DMP 工作在双循环模式。双采约每 50 ms 借 ADS 窗口检查 FIFO，约 200 ms 定时兜底。仅 IMU 时单独按 50 ms 定时，FIFO 默认由快速 I²C 的控制器中断推进。首次 DMP 装载分段让出 ADS/BLE，停止后休眠 | 基于 FIFO 深度选服务频率，降低独立唤醒。区分器件 INT1 与主控 I²C 事务 IRQ。拆长初始化，较慢设备的失败可以局部处理 |
| BLE 拥塞 | EEG 受资源不足影响时短时退避，IMU 仅保留最新姿态，设 45 ms 有效期，受限补发。诊断区分 ADS 采集、EEG 排队、IMU 发送及上位机格式错误 | 时序数据与实时姿态适用不同队列语义。协议栈受理通知与主机已收到是不同观测点 |
| LED 与待机 | 开机 GPIO 常亮 2 秒；断连后每 4 s 呼吸，峰值 60%。呼吸 PWM 的亮段使用 TIMER3 并约束 EM1。双采时 EEG 通知受理后 GPIO 最多每秒闪一次，借下一处理窗口在约 30 ms 后熄灭 | 装饰性负载应先算额外唤醒和时钟要求。深睡需同时验证引脚可唤醒、设备供电和复位语义，发布正常路径使用 EM0/1/2 |

V1.0.11 已实现 MCU 侧的五帧 DMA 批处理，采集期间保留 EM1。V1.0.12 改用逐帧唤醒、帧间可进入 EM2，BLE 仍五帧一包。厂商 IADC 的 PRS＋LDMA 示例用片上采集链，外接 ADS 使用 USART SPI，需按各段电源域和触发条件核对。项目的运动触发 EM4 在已做的台架试验中仅观察到定时器唤醒，未验证运动唤醒。 [旧版路径](https://github.com/Sunnymark7/Yswheel/blob/6092aafb9dfbf1f9dcfe634ac5a3202ea716a3dd/headband-firmware/readme.md) · [TI ADS1299 手册 §9.4.4](https://www.ti.com/lit/ds/symlink/ads1299.pdf) · [Silicon Labs IADC 示例](https://docs.silabs.com/bluetooth/5.0/bluetooth-lab-manuals/develop-power-optimized-ble-design-featuring-prs-adc-ldma)

## 哪些结论有证据

同一板约 3.29 V AEM、关采集灯、1M PHY、TX 载荷 251 B。15 ms 和 20 ms 的 90 秒双采窗口分别为 16.89 mA 和 17.06 mA，固件 EM2 计数为 85.61% 和 86.01%，两段均约 250 SPS，所读采集/队列/通知错误和主机格式错误为零。其他较短窗口有通知积压或丢弃。冷启动后 EEG 首包约 1.34 s、IMU 约 3.23 s。适用结论限于实际工况，长时丢包率、满电续航和各部分独立功耗仍待测。 [V1.0.12 实测与构建](https://github.com/Sunnymark7/Yswheel/blob/headband-v1.0.12/headband-firmware/readme.md#实机功耗与采集)

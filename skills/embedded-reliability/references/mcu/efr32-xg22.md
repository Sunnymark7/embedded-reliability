# Silicon Labs EFR32xG22

适用于 BG22、MG22、FG22 的型号定位与驱动审查。先核对 OPN、封装、板级引脚、硅修订、勘误、Gecko/Simplicity SDK 版本和真实编译定义。技能的读盘发现将 `.slcp` 型号文本当作构建线索。SLC 生成内容、最终链接和实板配置另行核对。其他 EFR32 系列使用各自的手册。

| 维度 | 需要核对的能力和边界 |
| --- | --- |
| PRS 路由 | 从具体引脚或定时器的 source/signal 出发，核对同步/异步 channel、consumer 实例、边沿转换和可用模式。使用 SDK/无线栈后核对剩余资源 |
| LETIMER/RTCC | 低频时钟来源和启动，相应模式是否计时，PRS 启动/重装、清中断和最坏唤醒延迟。区分 SDK sleeptimer 占用与直接硬件计时 |
| 采集和串行 | IADC→LDMA 的触发和供电域按手册验证。USART/SPI 和 I²C 分别核对实例、时钟、请求线、模式与 DMA/IRQ 停止顺序 |
| EM0/1/2 与 PM | 区分 CPU、外设、无线核及高速时钟的状态。明确由栈、SDK 驱动或应用持有 PM 要求，覆盖成功、错误与中止，避免重复持有。确认从低功耗恢复后所需时钟何时可用 |
| EM4 与唤醒 | 核对封装上的 EM4WU 映射、触发极性、GPIO 锁存/保持、外设供电和唤醒后的启动/复位路径。用真实引脚事件、复位原因及总线恢复验收 |
| 台架证据 | 用 AEM 或合适功率仪和逻辑分析仪核对供电域、采集完整性、无线参数、灯效和实际能量模式。使用固件计数时记录口径和关调试条件 |

参考 [EFR32xG22 参考手册](https://www.silabs.com/documents/public/reference-manuals/efr32xg22-rm.pdf) 中 CMU、EMU、PRS、LDMA 与 LETIMER 各章，以及目标 [BG22 产品资料与勘误入口](https://www.silabs.com/wireless/bluetooth/efr32bg22-series-2-socs)。电源管理 API 和默认组件按同版本 SDK 源码核对。[Power Manager 概览](https://docs.silabs.com/gecko-platform/latest/platform-service-power-manager-overview/)

外部 ADC、IMU 和 BLE 共存的参考实现见 [头环案例](../cases/headband-v1.0.12.md)。

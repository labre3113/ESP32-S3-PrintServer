<div align="center">

<img src="docs/banner.svg" alt="OnePrint · ESP32-S3 无线打印服务器（Brother HL-2260D 定制版）" width="100%" />

# OnePrint（Brother HL-2260D 定制版）

**基于 ESP32-S3-N16R8 的低功耗局域网无线打印服务器：面向 Brother HL-2260D 及兼容 USB 打印机，提供 AirPrint / Mopria、RAW 9100、网页端到端自动双面打印与专属 P-256 签名无线 OTA。**

[![目标硬件](https://img.shields.io/badge/Target-ESP32--S3--N16R8-E7352C?style=for-the-badge&logo=espressif&logoColor=white)](sdkconfig.defaults)
[![固件版本](https://img.shields.io/badge/Firmware-v0.4.57-0EA5E9?style=for-the-badge)](CMakeLists.txt)
[![CI 状态](https://img.shields.io/github/actions/workflow/status/labre3113/ESP32-S3-PrintServer/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/labre3113/ESP32-S3-PrintServer/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

**简体中文** · [English](README.en.md) · [上游项目 OnelongX/ESP32-S3-PrintServer](https://github.com/OnelongX/ESP32-S3-PrintServer)

[定制亮点](#本分支定制亮点) · [系统拓扑与端口](#系统拓扑与端口) · [快速开始](#快速开始) · [自动双面打印](#端到端自动双面打印) · [专属 OTA 与刷机](#专属签名-ota-与刷机) · [硬件与按键](#硬件接线与按键) · [故障排查](#故障排查) · [开发与测试](#开发与测试)

</div>

> [!NOTE]
> 本仓库基于 [OnelongX/ESP32-S3-PrintServer](https://github.com/OnelongX/ESP32-S3-PrintServer) 与 [ngxson/esp32-usb-to-airprint](https://github.com/ngxson/esp32-usb-to-airprint)（上游基线见 [UPSTREAM_REVISION](UPSTREAM_REVISION)）深度定制，面向 **YD-ESP32-23 (`ESP32-S3-N16R8`) + Brother HL-2260D (`04f9:006d`, `brother-brlaser`)** 的日常纯打印场景。所有协议与管理页面均为明文 HTTP / IPP / RAW，**仅限可信局域网内使用**，切勿映射至公网。

## 本分支定制亮点

相对上游 OnePrint，当前 **`0.4.57`** 定制分支主要完成以下改造：

- **端到端自动双面打印（`brother-brlaser` / HL-2260D）**：打通底层光栅驱动、IPP/mDNS 协议广播与浏览器端渲染，支持手机 AirPrint / Mopria 与网页端的长边/短边自动双面打印，单页文档自动回落单面避免空翻双面器。
- **「打印列表」核心视图重构**：原「最近的打印作业」升级为全宽 **打印列表**，支持行内 **取消打印**、动态进度条、**清空记录**（持久化于浏览器 `localStorage`，设备重启后自动归零）、简化 `已发送` 状态文案，以及 **`双面(长边)` / `双面(短边)`** 状态标识。
- **纯打印界面去噪精简**：移除网页扫描菜单、路由、耗材卡片与大块低频信息卡片；桌面端（`>= 761px`）自动隐藏与左侧边栏重复的入口；重做工作台「快速打印」对称双卡片（上传并打印 / 打印列表与管理）；低频设置项收拢为底部 2×2 紧凑网格。
- **专属 P-256 无线 OTA 签名链路**：[src/ota_public_key.inc](src/ota_public_key.inc) 已替换为独立 P-256 公钥锚点（私钥仅离线保管于仓库外）；独立 `/update` 页面隐藏 `oneprint.cloud` 官方检查卡片，保留本地 `.espota` 手动上传，免拔线无线升级。
- **CI 自动构建实机固件**：[.github/workflows/ci.yml](.github/workflows/ci.yml) 支持 `workflow_dispatch` 手动触发并直接产出 `firmware-esp32s3-n16r8` 实机固件产物（含 `usb_host_probe.bin`、`ota_data_initial.bin` 等），同时将上游过期 `capt-evidence.json` 哈希校验调整为非阻断告警。

## 核心能力

| 能力 | 用途 | 说明与边界 |
| :--- | :--- | :--- |
| **AirPrint / Mopria (IPP 631)** | iPhone、iPad、Mac 及兼容 Android 设备免驱无线打印 | 本地 ESP32-S3 直接光栅编码，不依赖电脑、NAS 或 CUPS；Brother HL-2260D 支持自动双面 |
| **RAW TCP 9100** | Windows / Linux 原厂驱动高速透传打印 | 直通 USB 打印机类 `7/1/1` 或 `7/1/2`；Windows 添加端口时请关闭 SNMP 状态查询 |
| **精简中文网页工作台** | 浏览器上传 PDF / 图片直接打印、预览、裁切旋转、证件拼版 | Svelte + PDF.js 前端本地渲染；内置单面 / 长边双面 / 短边双面选项与全宽打印列表 |
| **只读 USB 诊断** | `/usb-diagnostics.html` 与 `GET /api/usb-diagnostics` | 查看最近 32 条 USB 枚举与作业事件，不含 Wi-Fi 凭据或文档内容 |
| **专属签名 OTA** | `/update` 网页上传 `ESPSIGN1` `.espota` 固件包 | 仅接受由对应 P-256 私钥签名且版本号严格递增的固件，20 秒自检确认、180 秒失败自动回滚 |
| **虚拟 USB (USB/IP 3240)** | 可选将 USB 打印机透传至局域网电脑 | 按需接管，独占期间不可同时使用 AirPrint / 9100；详情见 [USB/IP 说明](docs/usbip.zh-CN.md) |

## 系统拓扑与端口

```text
           局域网路由器（2.4 GHz Wi-Fi / 建议静态 DHCP 绑定）
                                 │
                                 │ Wi-Fi 2.4 GHz
                    ┌────────────▼────────────┐
                    │   ESP32-S3-N16R8 开发板  │
                    │  OnePrint 定制版 0.4.57 │
                    │  Web:80 · IPP:631 · 9100 │
                    └────────────┬────────────┘
                                 │ 原生 USB-OTG 数据线
                    ┌────────────▼────────────┐
                    │    Brother HL-2260D     │
                    │   USB ID: 04f9:006d     │
                    │ 驱动: brother-brlaser   │
                    └─────────────────────────┘
```

| 入口 / 端口 | 路径或协议 | 说明 |
| :--- | :--- | :--- |
| **网页工作台** | `http://<设备IP>/` 或 `http://oneprint.local/` | 首页、文件打印（`/#/printer`）、本地文件、文档处理与设备设置 |
| **无线固件更新** | `http://<设备IP>/update` | 手动上传已签名 `.espota` 升级包（隐藏官方云更新卡片） |
| **OTA 状态查询** | `http://<设备IP>/update/status` | 返回当前版本、活动分区（`ota_0` / `ota_1`）、`valid` 与锁定状态 |
| **USB 诊断页** | `http://<设备IP>/usb-diagnostics.html` | 只读 USB 枚举、匹配驱动与近期事件诊断 |
| **AirPrint / IPP** | TCP `631`（`/ipp/print`） | 系统级免驱打印与双面属性协商 |
| **Windows RAW** | TCP `9100` | 原厂驱动 TCP/IP 端口直通打印 |
| **USB/IP** | TCP `3240` | 可选虚拟 USB 透传端口 |

## 快速开始

### 1. 硬件准备与安全接线

准备 **ESP32-S3-N16R8** 开发板（16 MB Flash / 8 MB Octal PSRAM，如 YD-ESP32-23）、稳定 5 V 供电、OTG 数据线与目标 USB 打印机。

- **COM / UART 口**：仅用于首次有线刷机与 115200 波特率串口日志调试。
- **原生 USB / OTG 口**：连接打印机（不是串口转换口），按板卡原理图提供 5 V VBUS。

> [!CAUTION]
> **USB-OTG 5 V 供电安全提示**：如果开发板背面已短接 `USB-OTG` 焊盘以向外输出 5 V VBUS，**将 `COM` 口连接电脑进行有线刷机或查看串口前，务必先拔掉 `USB` 口上的打印机线**，防止两路 5 V 电源倒灌损坏接口或主板。

### 2. 首次手机热点配网

1. 未配网的板子上电后，手机连接热点 **`OnePrint-Setup-XXXXXX`**（初始 WPA2 密码 **`12345678`**），提示“无互联网”时选择保持连接。
2. 浏览器访问 **`http://192.168.4.1/`**，选择 **2.4 GHz** Wi-Fi 并输入密码；设备连网拿到 IPv4 后才写入配置，失败不会覆盖原有可用配置。
3. 热点仍开启时，建议访问页面底部 **`/manage`** 修改默认热点密码。
4. 切回同一局域网，在路由器中为设备绑定静态 IP，之后通过 `http://<设备IP>/` 或 `http://oneprint.local/` 访问。

> 空闲时长按 **BOOT ≥ 6 秒后松开**可重开配网热点（可在热点中恢复 DHCP，无需重输已保存 Wi-Fi 密码）；连续连接原 Wi-Fi 失败约 30 秒也会自动拉起热点。

### 3. 日常打印方式

| 客户端 | 操作方法 |
| :--- | :--- |
| **iPhone / iPad / Mac** | 系统「打印」中选择 OnePrint（或自定义发现名），支持直接勾选双面打印 |
| **Android (Mopria)** | 系统打印服务自动发现局域网 IPP 打印机 |
| **网页端上传打印** | 打开工作台「上传并打印」或 `/#/printer`，拖入 PDF / 图片，在弹窗中选择单面 / 长边双面 / 短边双面并提交 |
| **Windows 原厂驱动** | 添加标准 TCP/IP 端口 → 填入设备 IP → 协议选 **RAW**、端口 **`9100`** → **取消勾选“启用 SNMP 状态”** → 选择 Brother HL-2260D 官方驱动 |

## 端到端自动双面打印

Brother HL-2260D 采用 `Owl-Maintain/brlaser`（HBP）协议，双面打印要求 `cupsBackSide: Rotated`（Apple URF `DM3` / PWG `rotated`）并配合 PCL 双面指令 `\033&l2S`（单面为 `\033&l0S`）。本分支已在全链路完成适配：

| 层级 | 关键文件 | 实现内容 |
| :--- | :--- | :--- |
| **光栅与驱动** | `components/airprint/printer_driver.c`、`raster.c`、`components/printers/brother_7360.c` | 启用 `.duplex = true` 与 PCL `\033&l2S`；声明 URF `DM3` / PWG `rotated` 并解析页头 `Duplex` / `Tumble` |
| **IPP 与 mDNS** | `components/airprint/airprint.c`、`src/airprint_esp.c` | 广播 `Duplex=T`、`sides-supported` 与 `pwg-raster-document-sheet-back=rotated`；补充 `IPP_OP_SEND_DOCUMENT` 两步提交 `sides` 解析兜底并在 `Get-Job-Attributes`、`/api/state`、`/events` 回显双面状态 |
| **网页工作台** | `web/src/components/PrintDialog.svelte`、`web/src/lib/print.ts`、`web/src/views/PrinterView.svelte` | 提供单面 / 长边翻页 / 短边翻页切换；长边翻页背面自动 180° 预旋转；多份奇数页自动补空白背面；**总页数为 1 页时自动回落单面**；打印列表实时显示 `双面(长边)` / `双面(短边)` |

## 专属签名 OTA 与刷机

### 无线签名 OTA 升级（推荐，免拔线）

设备信任 [src/ota_public_key.inc](src/ota_public_key.inc) 中的 65 字节非压缩 P-256 公钥；`ota_signed_header()` 要求新包版本号**严格大于**设备当前运行的 `PROJECT_VER`。

1. **递增版本并推送构建**：修改 [CMakeLists.txt](CMakeLists.txt) 中的 `PROJECT_VER`（如 `0.4.57` → `0.4.58`），提交推送至 `main` 并触发 GitHub Actions：
   ```bash
   git push origin main
   gh workflow run ci.yml --repo labre3113/ESP32-S3-PrintServer --ref main
   ```
2. **获取实机固件**：待 CI 完成后，从 `firmware-esp32s3-n16r8` 产物下载 `usb_host_probe.bin`（建议存放在已被 `.gitignore` 忽略的 `dist-bin/<版本>/`）。
3. **本地私钥签名并验签**：使用本地离线保存的 P-256 私钥将 `usb_host_probe.bin` 封装为 `ESPSIGN1` `.espota` 包，再用仓库脚本校验签名与摘要：
   ```bash
   python tools/verify_ota.py dist-bin/0.4.58/oneprint-0.4.58.espota src/ota_public_key.inc
   ```
4. **上传升级并验证**：浏览器打开 `http://<设备IP>/update` 上传 `.espota` 文件（或运行 `python tools/signed_ota.py <设备IP> <pkg.espota>`）。设备重启并在约 20 秒内自检确认（180 秒未确认自动回滚），全程保留 Wi-Fi 与 NVS 配置。升级后检查状态：
   ```bash
   curl http://<设备IP>/update/status
   # 期望输出包含新版本号、切换后的 ota 分区、valid 与 locked
   ```

> [!WARNING]
> **严禁**将 `build-qemu/` 仿真镜像或整片合并镜像（`0x0`）用于 `/update` 网页升级，也**严禁**将 QEMU 镜像刷入实机。

### 应急有线刷机（保留 Wi-Fi 与 NVS）

仅在设备无法通过无线升级时使用。**先拔掉 USB 口上的打印机线**，再通过 COM 口仅刷写 `0xf000` 与 `0x20000`（跳过 `0x9000` NVS 分区）：

```powershell
python -m esptool --chip esp32s3 --port COM4 --baud 460800 write-flash `
  --flash-mode dio --flash-freq 80m --flash-size 16MB `
  0xf000 dist-bin\0.4.57\ota_data_initial.bin `
  0x20000 dist-bin\0.4.57\usb_host_probe.bin
```

裸应用 `.bin` 也可在物理接触设备时通过「空闲长按 BOOT 3–5 秒 → 串口读取一次性验证码 → `/update` 上传」完成本地维护。

## 硬件接线与按键

| 接口 / 外设 | 说明 |
| :--- | :--- |
| **COM / UART** | 电脑有线烧录、115200 波特率串口日志 |
| **原生 USB / OTG** | 连接打印机（按开发板原理图提供 5 V VBUS） |
| **GPIO48 WS2812** | 板载 RGB 状态灯（独立于电源红灯） |
| **可选 SSD1315 OLED** | `VCC → 3V3`、`GND → GND`、`SCL → GPIO41`、`SDA → GPIO42`（上电前接好） |
| **可选扩展按键** | `GPIO4 ↔ GND` 同 BOOT 功能；`GPIO5 ↔ GND` 为 `on_user_button()` 入口 |

| BOOT / GPIO4 操作 | 当前行为（`0.4.57`） |
| :--- | :--- |
| OLED 休眠时短按 | 仅唤醒屏幕 |
| 空闲时双击 | 打印内置测试页 |
| 作业中长按约 2 秒 | 取消当前打印作业 |
| 空闲长按 3–5 秒后松开 | 解锁裸 `.bin` OTA（120 秒有效，串口打印一次性验证码） |
| 空闲长按 ≥ 6 秒后松开 | 重启并进入配网热点模式 |

**状态灯速查**（详见 [docs/status-led.md](docs/status-led.md)）：**蓝慢闪**＝连接 Wi-Fi，**蓝常亮**＝配网热点；**黄**＝在线但未匹配 USB 打印机；**绿常亮/闪烁**＝USB 就绪/打印中；**紫慢闪/快闪**＝OTA 解锁/刷写验证（**切勿断电**）；**红闪**＝近期作业报错；**白短闪**＝设备识别请求。

<details>
<summary>展开查看硬件接线与界面参考图</summary>

<p align="center">
  <img src="docs/IMG_3577.jpeg" alt="OnePrint 打印桥实物" width="76%" />
  <img src="docs/amazon.png" alt="双 USB 接口 ESP32-S3 开发板示例" width="42%" />
  <img src="docs/IMG_3538.jpeg" alt="COM 串口连接" width="42%" />
  <img src="docs/IMG_3568.jpeg" alt="SSD1315 OLED 状态显示" width="76%" />
</p>

| 工作台概览（上游参考） | 文件打印（上游参考） |
| :---: | :---: |
| ![工作台](docs/screenshot-workbench.png) | ![打印](docs/screenshot-printer.png) |
| **本地文件** | **USB 诊断** |
| ![文件](docs/screenshot-files.png) | ![USB 诊断](docs/screenshot-usb-diag.png) |

</details>

## 故障排查

| 现象 | 排查建议 |
| :--- | :--- |
| **网页无法访问** | 确认在同一局域网且未开启访客隔离；`.local` 不可用时改用静态 IP；静态 IP 配错可长按 BOOT ≥ 6 秒进热点恢复 DHCP |
| **iOS / Mac 提示“打印机不再可用”** | 先访问 `/usb-diagnostics.html` 确认 USB 枚举与驱动匹配，再核对作业终态与局域网 mDNS 发现 |
| **Windows 9100 端口卡住或异常** | 确认端口协议为 **RAW 9100** 且已**关闭 SNMP 状态查询**，并使用打印机原厂对应型号驱动 |
| **双面打印背面方向倒置** | Brother HL-2260D 使用 `rotated`（URF `DM3`）；确认客户端未叠加额外手动翻转，网页端可切换长边/短边翻页测试 |
| **OTA 上传后版本未变** | 检查新包 `PROJECT_VER` 是否严格高于当前运行版本、是否由与 `src/ota_public_key.inc` 匹配的私钥签名，并查看 `/update/status` |

## 安全与运维红线

- **严禁提交私密文件**：OTA 私钥（`.pem`）、`.env`、`src/local_config.h`、整片 Flash 备份以及本地构建产物 `dist-bin/` 均不得提交至 Git 仓库。
- **仅限可信局域网**：不要将 HTTP 80、IPP 631、RAW 9100、USB/IP 3240 端口映射至公网；配网热点开启后建议及时通过 `/manage` 修改默认热点密码。
- **同步上游注意**：从上游 `OnelongX/ESP32-S3-PrintServer` 合并更新时，注意保留本地的 [src/ota_public_key.inc](src/ota_public_key.inc)、[CMakeLists.txt](CMakeLists.txt) 递增版本号以及定制界面/双面改动。

## 开发与测试

### 前端工作台检查与构建

```bash
cd web
npm ci
npm run check   # Svelte / TypeScript 类型检查
npm test        # 单元测试
npm run build   # 生成 web/dist
```

### 宿主机模拟服务与 C 套件测试（POSIX 环境）

```bash
make -C host
(cd host && mkdir -p out && ./airprint_host)   # 本机模拟服务 http://localhost:8631/

# 便携 C 测试套件（ASan + UBSan）
SKIP_FIRMWARE_BUILD=1 bash tools/run_tests.sh
```

### ESP-IDF 实机与 QEMU 构建

```powershell
# 先激活 ESP-IDF 环境（CI 使用 espressif/idf:v6.1.1）
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-n16r8.ps1

# QEMU 仿真烟雾测试（产物位于 build-qemu/，切勿刷入实机）
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-n16r8.ps1 -Qemu
python tools/qemu_bridge_smoke.py <path-to-qemu-system-xtensa> --check-timeout
```

<details>
<summary>展开查看上游兼容机型文档与工程参考索引</summary>

本分支保留了上游全部内置驱动与详细技术文档，除 Brother HL-2260D 外，其他 USB 打印机兼容范围与专项说明请参考：

- Brother `brlaser` 驱动与系列说明：[docs/brother-brlaser.md](docs/brother-brlaser.md)
- 打印机兼容性审计总表：[docs/printer-compatibility.md](docs/printer-compatibility.md)
- 烧录与分区说明：[docs/flashing.md](docs/flashing.md)
- 虚拟 USB（USB/IP）配置与验证：[docs/usbip.zh-CN.md](docs/usbip.zh-CN.md)
- HP 冷启动固件缓存说明：[docs/hp-coldboot-safety.md](docs/hp-coldboot-safety.md)
- 工程约束与回归测试手册：[AGENTS.md](AGENTS.md)
- 环境变量与 PlatformIO 配置：[.env.example](.env.example)、[platformio.ini](platformio.ini)

</details>

## 后续规划（`0.4.58` 候选）

- 关闭非 QEMU 环境下 `src/cloud_control.c` 的后台默认 `oneprint.cloud` 轮询，并移除设置页中的 `<CloudSupport />` 卡片。
- 调整 `src/main.c` 中 `on_press()` 单击 BOOT 键行为，避免纯打印环境下触发扫描报错红灯。
- 优化 `PrintDialog.svelte` 能力锁定逻辑（覆盖默认 USB 队列）、页脚空耗材分隔符以及多份奇数页双面空白背面提示。
- 清理 `workbench.ts`、`scan_service.h` 与 `airprint.c` 兜底页中残留的扫描/耗材文案，修复 `PrinterView.svelte` 副标题间距细节。

## 许可证与致谢

本项目基于 [MIT License](LICENSE) 开源。

- 感谢上游项目 [OnelongX/ESP32-S3-PrintServer](https://github.com/OnelongX/ESP32-S3-PrintServer) 与 [ngxson/esp32-usb-to-airprint](https://github.com/ngxson/esp32-usb-to-airprint)
- 协议与驱动参考 [Owl-Maintain/brlaser](https://github.com/Owl-Maintain/brlaser)、[Gutenprint](https://gimp-print.sourceforge.io/) 及 Independent JPEG Group
- 前端工作台基于 [Svelte](https://svelte.dev/)（MIT）与 [PDF.js](https://mozilla.github.io/pdf.js/)（Apache-2.0）

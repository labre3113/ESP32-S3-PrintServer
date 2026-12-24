<div align="center">

<img src="docs/banner.svg" alt="OnePrint · ESP32-S3 Wireless Print Server (Brother HL-2260D Edition)" width="100%" />

# OnePrint (Brother HL-2260D Custom Edition)

**A low-power LAN wireless print server on ESP32-S3-N16R8: AirPrint / Mopria, RAW TCP 9100, end-to-end web auto-duplex printing for Brother HL-2260D & compatible USB printers, and private P-256 signed wireless OTA.**

[![Target](https://img.shields.io/badge/Target-ESP32--S3--N16R8-E7352C?style=for-the-badge&logo=espressif&logoColor=white)](sdkconfig.defaults)
[![Firmware](https://img.shields.io/badge/Firmware-v0.4.57-0EA5E9?style=for-the-badge)](CMakeLists.txt)
[![CI](https://img.shields.io/github/actions/workflow/status/labre3113/ESP32-S3-PrintServer/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/labre3113/ESP32-S3-PrintServer/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

[简体中文](README.md) · **English** · [Upstream OnelongX/ESP32-S3-PrintServer](https://github.com/OnelongX/ESP32-S3-PrintServer)

[Customizations](#customizations-over-upstream) · [Topology & Ports](#topology--ports) · [Quick Start](#quick-start) · [Auto-Duplex](#end-to-end-auto-duplex-printing) · [Signed OTA](#private-signed-ota--flashing) · [Hardware](#hardware--controls) · [Troubleshooting](#troubleshooting) · [Development](#development--testing)

</div>

> [!NOTE]
> This fork is customized from [OnelongX/ESP32-S3-PrintServer](https://github.com/OnelongX/ESP32-S3-PrintServer) and [ngxson/esp32-usb-to-airprint](https://github.com/ngxson/esp32-usb-to-airprint) (upstream baseline recorded in [UPSTREAM_REVISION](UPSTREAM_REVISION)) for daily **YD-ESP32-23 (`ESP32-S3-N16R8`) + Brother HL-2260D (`04f9:006d`, `brother-brlaser`)** print-only deployments. All protocols (HTTP / IPP / RAW) are plaintext — **use only on a trusted LAN** and never expose ports to the public internet.

## Customizations Over Upstream

Compared with upstream OnePrint, the current **`0.4.57`** firmware includes:

- **End-to-end automatic duplex printing (`brother-brlaser` / HL-2260D)**: Full support across the raster driver, IPP/mDNS negotiation, and browser workbench for long-edge and short-edge duplex printing, with automatic single-page fallback to simplex.
- **Redesigned "Print List" (`打印列表`) view**: Upgraded from a narrow recent-jobs box to a full-width Print List featuring inline **Cancel Print**, live progress bars, **Clear History** (persisted in `localStorage`, auto-reset after reboot), simplified completion copy, and **`双面(长边)` / `双面(短边)`** duplex badges.
- **Streamlined print-only UI**: Removed web scanning menus/routes, consumables cards, and redundant low-frequency cards; automatically hides desktop links already pinned in the sidebar (`>= 761px`); redesigned quick-print symmetric cards; consolidated secondary modules into a compact 2×2 grid.
- **Private P-256 wireless OTA chain**: [src/ota_public_key.inc](src/ota_public_key.inc) is pinned to a dedicated P-256 public key (private key kept offline outside the repository); the standalone `/update` page hides the upstream `oneprint.cloud` card and keeps local `.espota` manual upload.
- **Automated CI firmware artifacts**: [.github/workflows/ci.yml](.github/workflows/ci.yml) enables `workflow_dispatch` and publishes the `firmware-esp32s3-n16r8` hardware build (`usb_host_probe.bin`, `ota_data_initial.bin`, bootloader, partition table), while treating the stale upstream `capt-evidence.json` hash check as non-blocking.

## Core Capabilities

| Capability | Purpose | Notes & Boundaries |
| :--- | :--- | :--- |
| **AirPrint / Mopria (IPP 631)** | Driverless wireless printing from iOS, iPadOS, macOS, and Android | Local raster encoding directly on ESP32-S3 without a PC, NAS, or CUPS; auto-duplex enabled for Brother HL-2260D |
| **RAW TCP 9100** | High-speed passthrough for Windows / Linux vendor drivers | Direct passthrough for USB Printer Class `7/1/1` or `7/1/2`; disable SNMP status queries when configuring Windows TCP/IP ports |
| **Streamlined Web Workbench** | Upload PDFs / images in a browser with preview, crop/rotate, ID layout | Svelte + PDF.js client-side rendering; simplex / long-edge / short-edge duplex options and full-width Print List |
| **Read-Only USB Diagnostics** | `/usb-diagnostics.html` and `GET /api/usb-diagnostics` | Inspect the last 32 USB enumeration and job events without exposing Wi-Fi credentials or document contents |
| **Private Signed OTA** | Upload `ESPSIGN1` `.espota` packages at `/update` | Accepts only packages signed by the matching P-256 key with a strictly higher version; auto-confirms in ~20s or rolls back after 180s |
| **Virtual USB (USB/IP 3240)** | Optional USB-over-IP sharing for LAN computers | Exclusive mode while active (cannot run concurrently with AirPrint / RAW 9100); see [USB/IP guide](docs/usbip.zh-CN.md) |

## Topology & Ports

```text
           LAN Router (2.4 GHz Wi-Fi / static DHCP lease recommended)
                                 │
                                 │ Wi-Fi 2.4 GHz
                    ┌────────────▼────────────┐
                    │   ESP32-S3-N16R8 Board  │
                    │ OnePrint Custom 0.4.57  │
                    │ Web:80 · IPP:631 · 9100 │
                    └────────────┬────────────┘
                                 │ Native USB-OTG Cable
                    ┌────────────▼────────────┐
                    │    Brother HL-2260D     │
                    │   USB ID: 04f9:006d     │
                    │ Driver: brother-brlaser │
                    └─────────────────────────┘
```

| Endpoint / Port | Path or Protocol | Purpose |
| :--- | :--- | :--- |
| **Web Workbench** | `http://<device-ip>/` or `http://oneprint.local/` | Home, File Print (`/#/printer`), Local Files, Document Tools, Device Settings |
| **Wireless OTA** | `http://<device-ip>/update` | Manual upload for signed `.espota` firmware packages |
| **OTA Status** | `http://<device-ip>/update/status` | Reports active version, slot (`ota_0` / `ota_1`), `valid`, and lock state |
| **USB Diagnostics** | `http://<device-ip>/usb-diagnostics.html` | Read-only USB enumeration, matched driver, and recent event log |
| **AirPrint / IPP** | TCP `631` (`/ipp/print`) | Driverless printing and duplex capability negotiation |
| **Windows RAW** | TCP `9100` | Vendor-driver TCP/IP RAW passthrough |
| **USB/IP** | TCP `3240` | Optional virtual USB passthrough |

## Quick Start

### 1. Hardware & Safe Wiring

Use an **ESP32-S3-N16R8** board (16 MB Flash, 8 MB Octal PSRAM, e.g. YD-ESP32-23), a reliable 5 V supply, an OTG data cable, and a compatible USB printer.

- **COM / UART port**: Initial wired flashing and 115200 baud serial logs only.
- **Native USB / OTG port**: Connect the printer (not the UART port) and supply 5 V VBUS per your board schematic.

> [!CAUTION]
> **USB-OTG 5 V Safety Warning**: If your board's rear `USB-OTG` VBUS pad is bridged to power the USB port, **always unplug the printer cable from the USB port before connecting the `COM` port to a PC** for wired flashing or serial debugging, to prevent dual-5 V backfeed damage.

### 2. Wi-Fi Hotspot Provisioning

1. Power on an unconfigured board and join **`OnePrint-Setup-XXXXXX`** (initial WPA2 password **`12345678`**). Keep the connection if your phone reports no internet.
2. Open **`http://192.168.4.1/`**, select a **2.4 GHz** Wi-Fi network, and submit its password. Credentials are saved only after obtaining an IPv4 address.
3. While the setup hotspot is active, open **`/manage`** to change the default hotspot password.
4. Reconnect to your LAN, assign a static DHCP lease on your router if desired, and open `http://<device-ip>/` or `http://oneprint.local/`.

> While idle, hold **BOOT for at least 6 seconds and release** to reopen the provisioning portal (or recover DHCP without re-entering Wi-Fi credentials). Failed Wi-Fi connections also reopen the portal automatically after ~30 seconds.

### 3. Printing From Clients

| Client | Steps |
| :--- | :--- |
| **iOS / iPadOS / macOS** | Choose OnePrint (or your custom discovery name) in the system Print sheet; enable Double-Sided as needed |
| **Android (Mopria)** | Discovered automatically via LAN IPP / Mopria print service |
| **Web Workbench** | Open Quick Print or `/#/printer`, drop a PDF or image, select Simplex / Long-Edge Duplex / Short-Edge Duplex, and submit |
| **Windows Vendor Driver** | Add a Standard TCP/IP Port → enter device IP → choose **RAW** on port **`9100`** → **uncheck "SNMP Status Enabled"** → select the official Brother HL-2260D driver |

## End-to-End Auto-Duplex Printing

Brother HL-2260D (`Owl-Maintain/brlaser` HBP protocol) requires `cupsBackSide: Rotated` (Apple URF `DM3` / PWG `rotated`) paired with PCL duplex command `\033&l2S` (`\033&l0S` for simplex):

| Layer | Key Files | Implementation |
| :--- | :--- | :--- |
| **Raster & Driver** | `components/airprint/printer_driver.c`, `raster.c`, `components/printers/brother_7360.c` | Enables `.duplex = true` and PCL `\033&l2S`; advertises URF `DM3` / PWG `rotated` and parses `Duplex` / `Tumble` raster headers |
| **IPP & mDNS** | `components/airprint/airprint.c`, `src/airprint_esp.c` | Advertises `Duplex=T`, `sides-supported`, and `pwg-raster-document-sheet-back=rotated`; handles two-step `IPP_OP_SEND_DOCUMENT` `sides` parsing and exposes duplex status via `Get-Job-Attributes`, `/api/state`, and `/events` |
| **Web Workbench** | `web/src/components/PrintDialog.svelte`, `web/src/lib/print.ts`, `web/src/views/PrinterView.svelte` | Simplex / long-edge / short-edge selector; automatic 180° back-side pre-rotation for long-edge duplex; automatic blank back page padding for odd-page multi-copy jobs; **automatic fallback to simplex for 1-page jobs** |

## Private Signed OTA & Flashing

### Wireless Signed OTA (Recommended)

The device verifies `.espota` packages against the 65-byte uncompressed P-256 public key in [src/ota_public_key.inc](src/ota_public_key.inc), and `ota_signed_header()` requires the new `PROJECT_VER` to be **strictly greater** than the running version.

1. **Bump version & trigger CI**: Increment `PROJECT_VER` in [CMakeLists.txt](CMakeLists.txt) (e.g. `0.4.57` → `0.4.58`), push to `main`, and run CI:
   ```bash
   git push origin main
   gh workflow run ci.yml --repo labre3113/ESP32-S3-PrintServer --ref main
   ```
2. **Download hardware binary**: Retrieve `usb_host_probe.bin` from the `firmware-esp32s3-n16r8` GitHub Actions artifact (store under git-ignored `dist-bin/<version>/`).
3. **Sign offline & verify**: Wrap `usb_host_probe.bin` into an `ESPSIGN1` `.espota` package with your offline P-256 private key, then verify against the repository public key:
   ```bash
   python tools/verify_ota.py dist-bin/0.4.58/oneprint-0.4.58.espota src/ota_public_key.inc
   ```
4. **Upload & confirm**: Upload the `.espota` file at `http://<device-ip>/update` (or via `python tools/signed_ota.py <device-ip> <pkg.espota>`). The device reboots and confirms health within ~20 seconds (auto-rollback after 180s) while preserving NVS/Wi-Fi settings. Verify via:
   ```bash
   curl http://<device-ip>/update/status
   ```

> [!WARNING]
> **Never** upload `build-qemu/` emulation binaries or full merged `0x0` flash images to `/update`, and **never** flash QEMU images onto physical hardware.

### Emergency Wired Flash (Preserving NVS / Wi-Fi)

Use only when wireless OTA is unavailable. **Unplug the USB printer cable first**, then flash only `0xf000` and `0x20000` (leaving `0x9000` NVS untouched):

```powershell
python -m esptool --chip esp32s3 --port COM4 --baud 460800 write-flash `
  --flash-mode dio --flash-freq 80m --flash-size 16MB `
  0xf000 dist-bin\0.4.57\ota_data_initial.bin `
  0x20000 dist-bin\0.4.57\usb_host_probe.bin
```

## Hardware & Controls

| Interface / Peripheral | Purpose |
| :--- | :--- |
| **COM / UART** | Wired flashing and 115200 baud serial logs |
| **Native USB / OTG** | Printer connection (5 V VBUS per board schematic) |
| **GPIO48 WS2812** | RGB status LED (separate from power LED) |
| **Optional SSD1315 OLED** | `VCC → 3V3`, `GND → GND`, `SCL → GPIO41`, `SDA → GPIO42` (wire before power-on) |
| **Optional Buttons** | `GPIO4 ↔ GND` mirrors BOOT; `GPIO5 ↔ GND` triggers `on_user_button()` |

| BOOT / GPIO4 Gesture | Current Behavior (`0.4.57`) |
| :--- | :--- |
| Short press (OLED sleeping) | Wake screen only |
| Double press while idle | Print built-in test page |
| Hold ~2 s during an active job | Cancel current job |
| Hold 3–5 s while idle, then release | Unlock unsigned `.bin` OTA for 120 s (one-time code printed on serial) |
| Hold ≥ 6 s while idle, then release | Reboot into Wi-Fi setup hotspot |

Status LED reference: see [docs/status-led.md](docs/status-led.md).

## Troubleshooting

| Symptom | First Checks |
| :--- | :--- |
| **Cannot open Web UI** | Verify same LAN / no guest isolation; try static IP if `.local` fails; hold BOOT ≥ 6 s to reopen portal and restore DHCP |
| **"Printer is no longer available" on iOS/macOS** | Check `/usb-diagnostics.html` for USB enumeration and driver match, then inspect job final state and mDNS visibility |
| **Windows RAW 9100 stalls or misprints** | Verify TCP/IP port uses **RAW 9100** with **SNMP Status disabled** and the official model-specific vendor driver |
| **Duplex back side upside down** | Brother HL-2260D expects `rotated` (URF `DM3`); ensure the client is not applying extra manual flipping |
| **OTA upload does not switch version** | Confirm `PROJECT_VER` is strictly higher than the running version and signed with the key matching `src/ota_public_key.inc`; check `/update/status` |

## Security & Maintenance Rules

- **Never commit secrets or local dumps**: Keep private OTA keys (`.pem`), `.env`, `src/local_config.h`, full flash dumps, and `dist-bin/` outside Git.
- **Trusted LAN only**: Do not forward ports `80`, `631`, `9100`, or `3240` to the public internet; change the default hotspot password at `/manage`.
- **When syncing upstream**: Preserve [src/ota_public_key.inc](src/ota_public_key.inc), the monotonically increasing `PROJECT_VER` in [CMakeLists.txt](CMakeLists.txt), and the HL-2260D duplex / UI customizations.

## Development & Testing

```bash
# Web workbench type-check, unit tests, and production bundle
cd web && npm ci && npm run check && npm test && npm run build

# Native POSIX host simulator & C test suite (ASan + UBSan)
make -C host
SKIP_FIRMWARE_BUILD=1 bash tools/run_tests.sh
```

```powershell
# Hardware & QEMU ESP-IDF builds (CI uses espressif/idf:v6.1.1)
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-n16r8.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build-n16r8.ps1 -Qemu
```

<details>
<summary>Upstream compatibility & engineering documentation index</summary>

- Brother `brlaser` driver notes: [docs/brother-brlaser.md](docs/brother-brlaser.md)
- Printer compatibility audit: [docs/printer-compatibility.md](docs/printer-compatibility.md)
- Flashing & partitions: [docs/flashing.md](docs/flashing.md)
- Virtual USB (USB/IP): [docs/usbip.zh-CN.md](docs/usbip.zh-CN.md)
- HP cold-boot RAM firmware: [docs/hp-coldboot-safety.md](docs/hp-coldboot-safety.md)
- Engineering log & regression procedures: [AGENTS.md](AGENTS.md)

</details>

## Planned Cleanup (`0.4.58` Candidates)

- Disable default background `oneprint.cloud` polling in `src/cloud_control.c` (outside QEMU tests) and remove `<CloudSupport />` from Settings.
- Update single-press BOOT handling in `src/main.c` (`on_press()`) so print-only boards do not flash a scan error LED.
- Refine `PrintDialog.svelte` capability locking (`activeQueue`), empty-consumables footer separator, and odd-page multi-copy duplex hints.
- Remove remaining scan/consumables fallback strings in `workbench.ts`, `scan_service.h`, and `airprint.c`, plus fix subtitle spacing in `PrinterView.svelte`.

## License & Acknowledgements

Released under the [MIT License](LICENSE). Built on [OnelongX/ESP32-S3-PrintServer](https://github.com/OnelongX/ESP32-S3-PrintServer) and [ngxson/esp32-usb-to-airprint](https://github.com/ngxson/esp32-usb-to-airprint), with protocol references from [Owl-Maintain/brlaser](https://github.com/Owl-Maintain/brlaser), [Gutenprint](https://gimp-print.sourceforge.io/), and the Independent JPEG Group; frontend powered by [Svelte](https://svelte.dev/) and [PDF.js](https://mozilla.github.io/pdf.js/).

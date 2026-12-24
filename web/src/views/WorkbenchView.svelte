<script lang="ts">
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Usb from '@lucide/svelte/icons/usb';
  import Printer from '@lucide/svelte/icons/printer';
  import Upload from '@lucide/svelte/icons/upload';
  import Wifi from '@lucide/svelte/icons/wifi';
  import { device } from '../lib/device.svelte';
  import { files, isSupported, prepareFile, saveFile } from '../lib/files.svelte';
  import { work } from '../lib/process.svelte';
  import { sections } from '../lib/navigation';
  import { openPrint, toast } from '../lib/ui.svelte';
  import { overview } from '../lib/workbench';
  import { displayError } from '../lib/zh';
  let { hasUpdate }: { hasUpdate: boolean } = $props();
  const state = $derived(overview(device));
  let fileInput: HTMLInputElement;
  const printing = $derived(device.online && device.printer?.state === 'processing');

  async function uploadPrint(e: Event) {
    const list = (e.target as HTMLInputElement).files;
    const file = list?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!file) return;
    if (!isSupported(file.type, file.name)) return toast('请选择 PDF 或图片', 'error');
    try {
      const f = await prepareFile({ name: file.name, blob: file, source: 'upload' });
      void saveFile(f).catch((err) => {
        toast(`未保存到本地文件：${displayError(err, '浏览器存储不可用')}。仍可打印。`);
      });
      openPrint(f);
    } catch (err) {
      toast(`无法打开「${file.name}」：${displayError(err, '无法读取文件')}`, 'error');
    }
  }
</script>
<div class="desk">
  <header><small>OnePrint &nbsp;/&nbsp; ESP32-S3</small><h1>工作台</h1></header>
  <section class="device" aria-label="设备状态">
    <div class="device-head"><span>当前设备</span><b><i class="dot"></i>打印桥{state.bridge}</b></div>
    <h2>{state.model}</h2>
    <dl><div><dt>打印驱动</dt><dd>{state.usb}</dd></div></dl>
    <p role="status">{state.activity}</p>
  </section>
  <section>
    <h2>快速打印</h2>
    <div class="primary">
      <button type="button" class="action action-primary" onclick={() => fileInput.click()} disabled={!device.online}>
        <span class="icons">
          <i class="solid"><Upload size={22}/></i>
          <span class="badge-action">立即上传</span>
        </span>
        <strong>上传并打印</strong>
        <span class="hint">直接选择 PDF 或图片，快速设置单双面并打印</span>
      </button>
      <a href="#/printer" class="action">
        <span class="icons">
          <i><Printer size={22}/></i>
          {#if printing}
            <span class="badge-live"><b class="dot"></b>正在打印</span>
          {:else}
            <ArrowUpRight size={17}/>
          {/if}
        </span>
        <strong>打印列表与管理</strong>
        <span class="hint">查看打印队列、取消打印及连接设置</span>
      </a>
    </div>
    <input bind:this={fileInput} type="file" accept="application/pdf,image/*" hidden onchange={uploadPrint} />
  </section>
  <section><h2>文件与工具</h2><div class="tools">
    {#each sections.slice(1) as it}
      <a href={'#/'+it.id}><it.icon size={21}/><span class="grow"><strong>{it.label}</strong><span class="hint">{it.hint}</span></span>
        {#if it.id === 'files'}<small>{files.loaded ? `${files.list.length} 个文件` : '…'}</small>{/if}
        {#if it.id === 'process'}<small>{work.loaded ? `${work.items.length} 页` : '…'}</small>{/if}<ChevronRight size={16}/></a>
    {/each}
    <a href="/setup" class="desktop-last" title="连接或切换 Wi-Fi 网络"><Wifi size={21}/><span class="grow"><strong>配网 / 切换 Wi-Fi</strong><span class="hint">连接新的 Wi-Fi 网络，热点和局域网都可用</span></span><ChevronRight size={16}/></a>
    <a href="/usb-diagnostics.html" class="mobile-only" target="_blank" rel="noopener noreferrer" title="在新标签页打开 USB 诊断"><Usb size={21}/><span class="grow"><strong>USB 诊断</strong><span class="hint">查看 USB 接入记录与驱动状态</span></span><ChevronRight size={16}/></a>
    {#if hasUpdate}<a href="/update" class="mobile-only"><Upload size={21}/><span class="grow"><strong>固件更新</strong><span class="hint">查看当前版本或手动上传固件</span></span><ChevronRight size={16}/></a>{/if}
  </div></section>
</div>
<style>
  .desk{max-width:900px;margin:auto;display:grid;gap:24px}.desk header small{font-size:.75rem;font-weight:650;letter-spacing:.09em;color:var(--accent)}h1{font-size:clamp(1.7rem,3vw,2.35rem);margin-top:4px}h2{margin-bottom:10px}
  .device{background:#124d42;color:#fff;border-radius:18px;padding:20px 24px;overflow-wrap:anywhere}.device-head,.icons{display:flex;justify-content:space-between;align-items:center}.device-head{font-size:.8rem;color:#dbefe7}.device-head b{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;background:#ffffff16;border-radius:20px}.device h2{font-size:clamp(1.3rem,3vw,1.9rem);margin:8px 0 15px}.device dl{display:flex;margin:0;gap:clamp(20px,6vw,70px)}dt{color:#cae4d9;font-size:.78rem}dd{margin:3px 0 0;font-weight:600}.device p{margin-top:16px;padding-top:12px;border-top:1px solid #ffffff36;font-size:.88rem}
  .primary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  a,button.action{color:var(--text);text-decoration:none;font:inherit;text-align:left;cursor:pointer}
  button.action:disabled{opacity:.55;cursor:not-allowed}
  a:hover,a:focus-visible,button.action:hover:not(:disabled),button.action:focus-visible{background:var(--accent-soft)}
  .action,.tools{border:1px solid var(--border);background:var(--surface);border-radius:15px}
  .action{padding:18px;display:flex;flex-direction:column;align-items:stretch;transition:border-color .15s,background .15s,box-shadow .15s}
  .action:hover:not(:disabled){border-color:color-mix(in srgb,var(--accent) 40%,var(--border));box-shadow:0 4px 14px color-mix(in srgb,var(--accent) 10%,transparent)}
  .action-primary{background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 10%,var(--surface)),var(--surface));border-color:color-mix(in srgb,var(--accent) 30%,var(--border))}
  .action-primary:hover:not(:disabled){background:linear-gradient(135deg,color-mix(in srgb,var(--accent) 16%,var(--surface)),var(--surface))}
  .icons{color:var(--muted);margin-bottom:14px}
  .icons i{background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;border-radius:12px;width:42px;height:42px}
  .icons i.solid{background:var(--accent);color:#fff}
  .badge-action,.badge-live{display:inline-flex;align-items:center;gap:5px;font-size:.75rem;font-weight:650;padding:4px 10px;border-radius:999px;background:var(--accent-soft);color:var(--accent)}
  .badge-live .dot{width:6px;height:6px;background:var(--accent)}
  .action strong{font-size:1rem}
  .hint{display:block;font-size:.82rem;color:var(--muted);margin-top:4px;line-height:1.55}
  .tools a{display:flex;align-items:center;gap:12px;padding:13px 16px;min-height:48px;color:var(--accent)}
  .tools a:first-child{border-radius:15px 15px 0 0}.tools a:last-child{border-radius:0 0 15px 15px}.tools a+a{border-top:1px solid var(--border)}.tools strong{color:var(--text)}.tools small{color:var(--muted)}
  @media(min-width:761px){.tools a.mobile-only{display:none}.tools a.desktop-last{border-radius:0 0 15px 15px}}
  @media(max-width:760px){.desk{gap:19px}.device{padding:16px 18px}.action{padding:14px}.icons{margin-bottom:10px}}
  @media(max-width:640px){.primary{grid-template-columns:1fr}}
</style>

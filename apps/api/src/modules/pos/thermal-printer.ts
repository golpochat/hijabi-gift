import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import { randomBytes } from 'crypto';
import { unlink, writeFile } from 'fs/promises';
import net from 'net';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export type PrintResult = { printed: boolean; error?: string };

@Injectable()
export class ThermalPrinterService {
  private readonly log = new Logger(ThermalPrinterService.name);

  async send(payload: Buffer): Promise<PrintResult> {
    const host = process.env.POS_PRINTER_HOST?.trim();
    const printerName = process.env.POS_PRINTER_NAME?.trim();
    const portName = process.env.POS_PRINTER_PORT?.trim();
    if (host) {
      const tcpPort = Number(process.env.POS_PRINTER_TCP_PORT ?? 9100);
      return this.sendTcp(host, tcpPort, payload);
    }
    if (printerName) {
      if (process.platform !== 'win32') {
        return { printed: false, error: 'Windows printer-queue print is implemented for Windows.' };
      }
      return this.sendWindows(printerName, payload);
    }
    if (portName) {
      if (process.platform !== 'win32') {
        return { printed: false, error: 'USB serial print is implemented for Windows (COM port).' };
      }
      return this.sendCom(portName, payload);
    }
    return {
      printed: false,
      error: 'Set POS_PRINTER_NAME (Windows USB queue), POS_PRINTER_PORT (USB COM), or POS_PRINTER_HOST.',
    };
  }

  private sendTcp(host: string, port: number, payload: Buffer): Promise<PrintResult> {
    return new Promise((resolve) => {
      const socket = net.connect({ host, port });
      const fail = (error: string) => {
        socket.destroy();
        this.log.warn(error);
        resolve({ printed: false, error });
      };
      socket.setTimeout(5000);
      socket.on('connect', () => {
        socket.write(payload, (err) => {
          socket.end();
          if (err) fail(err.message);
          else resolve({ printed: true });
        });
      });
      socket.on('timeout', () => fail(`Printer ${host}:${port} timed out`));
      socket.on('error', (err) => fail(err.message));
    });
  }

  private async sendWindows(printerName: string, payload: Buffer): Promise<PrintResult> {
    const id = randomBytes(8).toString('hex');
    const file = path.join(os.tmpdir(), `hijabi-ticket-${id}.bin`);
    const scriptFile = path.join(os.tmpdir(), `hijabi-ticket-${id}.ps1`);
    const printer = printerName.replace(/'/g, "''");
    const quoted = file.replace(/'/g, "''");
    const script = [
      "$ErrorActionPreference = 'Stop'",
      `$printer = '${printer}'`,
      `$bytes = [System.IO.File]::ReadAllBytes('${quoted}')`,
      "Add-Type -TypeDefinition @'",
      'using System;',
      'using System.Runtime.InteropServices;',
      'public class HijabiRawPrint {',
      '  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]',
      '  public class DOCINFO {',
      '    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;',
      '    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;',
      '    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;',
      '  }',
      '  [DllImport("winspool.Drv", EntryPoint="OpenPrinterW", SetLastError=true, CharSet=CharSet.Unicode)]',
      '  public static extern bool OpenPrinter(string src, out IntPtr hPrinter, IntPtr pd);',
      '  [DllImport("winspool.Drv", EntryPoint="ClosePrinter", SetLastError=true)]',
      '  public static extern bool ClosePrinter(IntPtr hPrinter);',
      '  [DllImport("winspool.Drv", EntryPoint="StartDocPrinterW", SetLastError=true, CharSet=CharSet.Unicode)]',
      '  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In] DOCINFO di);',
      '  [DllImport("winspool.Drv", EntryPoint="EndDocPrinter", SetLastError=true)]',
      '  public static extern bool EndDocPrinter(IntPtr hPrinter);',
      '  [DllImport("winspool.Drv", EntryPoint="StartPagePrinter", SetLastError=true)]',
      '  public static extern bool StartPagePrinter(IntPtr hPrinter);',
      '  [DllImport("winspool.Drv", EntryPoint="EndPagePrinter", SetLastError=true)]',
      '  public static extern bool EndPagePrinter(IntPtr hPrinter);',
      '  [DllImport("winspool.Drv", EntryPoint="WritePrinter", SetLastError=true)]',
      '  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);',
      '  public static string Send(string printer, byte[] bytes) {',
      '    IntPtr h;',
      '    if (!OpenPrinter(printer, out h, IntPtr.Zero)) return "OpenPrinter failed " + Marshal.GetLastWin32Error();',
      '    var di = new DOCINFO();',
      '    di.pDocName = "Hijabi Gift receipt";',
      '    di.pDataType = "RAW";',
      '    if (!StartDocPrinter(h, 1, di)) { int e = Marshal.GetLastWin32Error(); ClosePrinter(h); return "StartDocPrinter failed " + e; }',
      '    StartPagePrinter(h);',
      '    IntPtr p = Marshal.AllocHGlobal(bytes.Length);',
      '    Marshal.Copy(bytes, 0, p, bytes.Length);',
      '    int written;',
      '    bool ok = WritePrinter(h, p, bytes.Length, out written);',
      '    int err = Marshal.GetLastWin32Error();',
      '    Marshal.FreeHGlobal(p);',
      '    EndPagePrinter(h);',
      '    EndDocPrinter(h);',
      '    ClosePrinter(h);',
      '    if (!ok || written != bytes.Length) return "WritePrinter failed " + err;',
      '    return "wrote " + written;',
      '  }',
      '}',
      "'@",
      '$result = [HijabiRawPrint]::Send($printer, $bytes)',
      "if ($result -notlike 'wrote *') { throw $result }",
      '$deadline = (Get-Date).AddSeconds(12)',
      'do {',
      '  $queue = Get-Printer -Name $printer',
      '  $jobs = @(Get-PrintJob -PrinterName $printer -ErrorAction SilentlyContinue)',
      "  if ($queue.PrinterStatus -match 'Error|Offline|PaperOut|PaperJam|DoorOpen|UserIntervention|NotAvailable') {",
      '    throw "Printer $($queue.PrinterStatus)"',
      '  }',
      "  if ($jobs.Count -eq 0) { exit 0 }",
      "  if ($jobs | Where-Object { $_.JobStatus -match 'Error|Offline|PaperOut|Blocked|Deleted' }) {",
      '    throw (($jobs | ForEach-Object { $_.JobStatus }) -join ", ")',
      '  }',
      '  Start-Sleep -Milliseconds 300',
      '} while ((Get-Date) -lt $deadline)',
      "throw 'Printer did not finish the job'",
    ].join('\n');
    try {
      await writeFile(file, payload);
      await writeFile(scriptFile, script, 'utf8');
      await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptFile], {
        timeout: 25000,
        windowsHide: true,
      });
      return { printed: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'USB printer write failed';
      this.log.warn(error);
      return { printed: false, error };
    } finally {
      await unlink(file).catch(() => undefined);
      await unlink(scriptFile).catch(() => undefined);
    }
  }

  private async sendCom(portName: string, payload: Buffer): Promise<PrintResult> {
    const port = portName.replace(/:$/, '').toUpperCase();
    const file = path.join(os.tmpdir(), `hijabi-ticket-${randomBytes(8).toString('hex')}.bin`);
    const quoted = file.replace(/'/g, "''");
    const script = [
      `$p = New-Object System.IO.Ports.SerialPort '${port}',38400,None,8,One`,
      '$p.DtrEnable = $true',
      '$p.RtsEnable = $true',
      '$p.Handshake = [System.IO.Ports.Handshake]::None',
      '$p.WriteTimeout = 15000',
      '$p.Open()',
      `$bytes = [System.IO.File]::ReadAllBytes('${quoted}')`,
      '$p.Write($bytes, 0, $bytes.Length)',
      'Start-Sleep -Milliseconds 400',
      '$p.Close()',
    ].join('; ');
    try {
      await writeFile(file, payload);
      await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
        timeout: 25000,
        windowsHide: true,
      });
      return { printed: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'USB printer write failed';
      this.log.warn(error);
      return { printed: false, error };
    } finally {
      await unlink(file).catch(() => undefined);
    }
  }
}

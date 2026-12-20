using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Entry
{
    [STAThread]
    public static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        string root = AppDomain.CurrentDomain.BaseDirectory;
        Directory.SetCurrentDirectory(root);
        bool test = args.Contains("--self-test");
        try {
            Directory.CreateDirectory(".state");
            bool first;
            using (var mutex = new Mutex(true, @"Local\PiLab-Desktop-" + Config.Port, out first)) {
                if (!first) {
                    if (!test) MessageBox.Show("PiLab 已在运行。请切换到已有窗口。\nPiLab is already running.", "PiLab");
                    return 2;
                }
                using (var form = new Desktop(test, args.Contains("--browser"))) {
                    Application.Run(form);
                    return form.Result;
                }
            }
        } catch (Exception ex) {
            if (test) File.WriteAllText(".state/desktop-test.log",ex.ToString());
            else MessageBox.Show(ex.Message,"PiLab",MessageBoxButtons.OK,MessageBoxIcon.Error);
            return 1;
        }
    }
}

internal static class Config
{
    public static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    public static readonly string Node = Path.Combine(Root, @"runtime\node.exe");
    public static readonly int Port = ReadPort();
    public static readonly string Origin = "http://127.0.0.1:" + Port;
    public static readonly string Version = Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
    static int ReadPort()
    {
        int n;
        if (int.TryParse(Environment.GetEnvironmentVariable("PILAB_DESKTOP_PORT"),out n) && n >= 1024 && n <= 65535) return n;
        return 8789;
    }

    public static ProcessStartInfo StartInfo(string file, string args)
    {
        var info = new ProcessStartInfo(file,args) {
            UseShellExecute = false, CreateNoWindow = true,
            WorkingDirectory = Root, RedirectStandardInput = true,
            RedirectStandardOutput = true, RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
        };
        var env = info.EnvironmentVariables;
        env["PATH"] = Path.Combine(Root,"runtime") + ";" + env["PATH"];
        env["PILAB_PORT"] = Port.ToString();
        env["PYTHONUTF8"] = "1";
        foreach (string key in new [] {"NODE_OPTIONS","NODE_PATH","PILAB_BRIDGE","PILAB_TEST_STATE","PSModulePath"}) env.Remove(key);
        return info;
    }
    public static string SafeLog(string line)
    {
        return Regex.Replace(line, @"(#[0-9a-fA-F]{48}|[0-9a-fA-F]{48}\b)", "[session]");
    }
    public static void Open(string path)
    {
        Process.Start(new ProcessStartInfo(path) {UseShellExecute=true});
    }
}

internal sealed class Desktop : Form
{
    readonly bool testing;
    bool external, busy, quitting, switching, english;
    Process host;
    WebView2 web;
    string mode = "", url;
    readonly ToolStrip strip = new ToolStrip();
    readonly ToolStripLabel status = new ToolStripLabel();
    readonly ToolStripDropDownButton modes = new ToolStripDropDownButton();
    readonly ToolStripDropDownButton tools = new ToolStripDropDownButton();
    readonly ToolStripButton examples = new ToolStripButton();
    readonly ToolStripButton folder = new ToolStripButton();
    readonly ToolStripButton stop = new ToolStripButton();
    readonly ToolStripButton locale = new ToolStripButton();
    readonly ToolStripButton guide = new ToolStripButton();
    readonly Label message = new Label();
    readonly Button browserLink = new Button();
    public int Result;

    string T(string zh, string en) { return english ? en : zh; }
    string ModeLabel(string name)
    {
        if (name == "serve") return T("树莓派 + ROS 2","Pi + ROS 2");
        if (name == "mcu") return T("单片机","MCU");
        return T("本地预览","Preview");
    }
    bool HasPi { get { return File.Exists(".state/os.img") && File.Exists(".state/known_hosts"); } }
    bool HasMcu { get { return Directory.Exists(".state/stm32") || Directory.Exists("esp32/.state"); } }

    public Desktop(bool test, bool browser)
    {
        testing = test; external = browser;
        Result = test ? 1 : 0;
        english = File.Exists(".state/desktop-en");
        Text = "PiLab   " + Config.Version;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(243,247,252);
        Font = new Font("Microsoft YaHei UI",9f);
        AutoScaleMode = AutoScaleMode.Dpi;
        MinimumSize = new Size(940,640);
        Size = new Size(1440,940);
        StartPosition = FormStartPosition.CenterScreen;
        if (test) {
            StartPosition = FormStartPosition.Manual;
            Location = new Point(-24000,-24000);
            ShowInTaskbar = false;
        } else WindowState = FormWindowState.Maximized;
        strip.GripStyle = ToolStripGripStyle.Hidden;
        strip.Dock = DockStyle.Bottom;
        strip.BackColor = Color.FromArgb(232,239,250);
        strip.ForeColor = Color.FromArgb(28,55,102);
        strip.Padding = new Padding(11,3,10,3);
        strip.Font = Font;
        strip.RenderMode = ToolStripRenderMode.System;
        status.ForeColor = Color.FromArgb(5,117,99);
        strip.Items.AddRange(new ToolStripItem[] {status,new ToolStripSeparator(),modes,tools,stop,new ToolStripSeparator(),examples,folder,guide,locale});
        foreach (ToolStripItem item in strip.Items) item.Padding = new Padding(6,4,6,4);
        locale.Alignment = ToolStripItemAlignment.Right;
        examples.Click += delegate {
            try {
                string dir = Directory.GetDirectories(@"samples\output", "PiLab-*").First(d => File.Exists(Path.Combine(d,"02-rover.robot.json")));
                Config.Open(Path.GetFullPath(dir));
            } catch (Exception ex) { Error(ex.Message); }
        };
        folder.Click += delegate { Config.Open(Config.Root); };
        stop.Click += async delegate { await PowerOff(); };
        locale.Click += async delegate {
            try {
                SetLanguage(!english);
                if (web != null && web.CoreWebView2 != null)
                    await web.ExecuteScriptAsync("document.querySelector('[data-lang=" + (english ? "en" : "zh-CN") + "]')?.click()");
            } catch(Exception ex) { Error(ex.Message); }
        };
        guide.Click += delegate { Config.Open("https://github.com/HuangXiang103/PiLab/blob/main/windows/README.md"); };
        message.Dock = DockStyle.Fill;
        message.Font = new Font("Microsoft YaHei UI",13);
        message.ForeColor = Color.FromArgb(30,61,117);
        message.TextAlign = ContentAlignment.MiddleCenter;
        browserLink.Visible = false;
        browserLink.Height = 50;
        browserLink.Dock = DockStyle.Bottom;
        browserLink.Click += delegate { OpenBrowser(); };
        Controls.AddRange(new Control[]{message,browserLink,strip});
        Translate();
        Shown += async delegate {
            try {
                message.Text = T("正在打开机器人工作台…","Starting Robot Studio…");
                await Switch("preview");
                if (testing) await Smoke();
            } catch(Exception ex) {
                if (testing) { File.WriteAllText(".state/desktop-test.log",ex.ToString()); Close(); }
                else { message.Text = ex.Message; Error(ex.Message); }
            }
        };
        FormClosing += delegate(object sender, FormClosingEventArgs e) {
            if (busy || switching) {
                e.Cancel = true;
                if (!testing) Error(T("请等待当前任务结束，再关闭工作台。","Wait for the active task to finish."));
                return;
            }
            if (!testing && mode != "" && (mode != "preview" || ExternalVm())) {
                if (MessageBox.Show(T("请先保存项目。关闭窗口会断开会话，已启动的虚拟机会继续运行。如需关机，请先点底部的「安全关机」。\n\n现在关闭？",
                    "Save changes before closing. Sessions will disconnect. A running Pi will stay on. Use Shut down Pi first to stop it.\n\nClose now?"),
                    "PiLab",MessageBoxButtons.OKCancel,MessageBoxIcon.Information) != DialogResult.OK) { e.Cancel = true; return; }
            }
            quitting = true;
            if (web != null) web.Dispose();
            StopHost();
        };
    }

    bool ExternalVm()
    {
        int pid;
        try {
            if (!int.TryParse(File.ReadAllText(".state/vm.pid"),out pid)) return false;
            using (var p = Process.GetProcessById(pid)) return p.ProcessName.StartsWith("qemu-system-aarch64",StringComparison.OrdinalIgnoreCase);
        } catch { return false; }
    }

    void SetLanguage(bool en)
    {
        if (english == en) return;
        english = en;
        Translate();
        if (testing) return;
        if (english) File.WriteAllText(".state/desktop-en","en");
        else if (File.Exists(".state/desktop-en")) File.Delete(".state/desktop-en");
    }

    void Translate()
    {
        modes.Text = T("切换模式","Mode");
        modes.DropDownItems.Clear();
        foreach (var item in new [] {"preview","mcu","serve"}) {
            string name = item;
            modes.DropDownItems.Add(ModeLabel(name),null,async delegate { await RequestMode(name); });
        }
        tools.Text = T("环境管理","Environments");
        tools.DropDownItems.Clear();
        tools.DropDownItems.Add(T("安装树莓派与 ROS 2","Install Pi and ROS 2"),null,async delegate { await Setup("Pi"); });
        tools.DropDownItems.Add(T("安装单片机工具链","Install MCU tools"),null,async delegate { await Setup("MCU"); });
        tools.DropDownItems.Add(T("安装完整环境","Install everything"),null,async delegate { await Setup("Full"); });
        tools.DropDownItems.Add(new ToolStripSeparator());
        tools.DropDownItems.Add(T("检查本机环境","Check installation"),null,async delegate { await Diagnostics(); });
        tools.DropDownItems.Add(T("开发 PowerShell","Developer PowerShell"),null,delegate {
            try {
                var cmd = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),"-NoLogo -NoProfile");
                cmd.UseShellExecute = false;
                cmd.WorkingDirectory = Config.Root;
                cmd.EnvironmentVariables["PATH"] = Path.Combine(Config.Root,"runtime") + ";" +
                    Path.Combine(Config.Root,@"runtime\python") + ";" + cmd.EnvironmentVariables["PATH"];
                cmd.EnvironmentVariables.Remove("PSModulePath");
                Process.Start(cmd);
            } catch (Exception ex) { Error(ex.Message); }
        });
        stop.Text = T("安全关机","Shut down Pi");
        examples.Text = T("示例项目","Examples");
        folder.Text = T("工作目录","Workspace");
        guide.Text = T("使用指南","Guide");
        locale.Text = english ? "中文" : "EN";
        browserLink.Text = T("在浏览器打开工作台","Open workbench in browser");
        RefreshState();
    }

    void RefreshState()
    {
        status.Text = "●  " + (mode == "" ? T("未连接","Offline") : ModeLabel(mode));
        stop.Enabled = HasPi;
        Text = "PiLab   " + Config.Version + (mode == "" ? "" : "    ·    " + ModeLabel(mode));
    }
    void Error(string text)
    {
        if (!testing && !quitting) MessageBox.Show(this,text,"PiLab",MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
    bool Saved()
    {
        return MessageBox.Show(this,T("切换模式会重载工作台并断开当前会话。请先保存源码和装配项目。\n\n继续切换？",
            "Switching modes reloads the workbench and closes active sessions. Save your code and assemblies first.\n\nContinue?"),
            "PiLab",MessageBoxButtons.OKCancel,MessageBoxIcon.Information) == DialogResult.OK;
    }

    async Task RequestMode(string next)
    {
        if (busy || switching) return;
        try {
            if (next == mode && host != null && !host.HasExited) { if (external) OpenBrowser(); return; }
            if (next == "serve" && !HasPi) { await Setup("Pi"); return; }
            if (next == "mcu" && !HasMcu) { await Setup("MCU"); return; }
            if (mode == "" || Saved()) await Switch(next);
        } catch(Exception ex) { Error(ex.Message); }
    }

    void StopHost()
    {
        var p = host; host = null; url = null;
        if (p == null) return;
        try {
            if (!p.HasExited) {
                p.StandardInput.Close();
                if (!p.WaitForExit(4000)) p.Kill();
            }
        } catch (InvalidOperationException) { }
        finally { p.Dispose(); }
    }
    async Task Switch(string next)
    {
        switching = true;
        strip.Enabled = false;
        try {
            if (next == "serve") {
                status.Text = T("启动树莓派…","Booting Pi…");
                await Run(Config.Node,"lab.mjs boot",null);
            }
            if (web != null) { web.Dispose(); web = null; }
            StopHost();
            mode = "";
            status.Text = T("启动本地服务…","Starting local service…");
            var ready = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var p = new Process { StartInfo = Config.StartInfo(Config.Node,"lab.mjs " + next + " --desktop"), EnableRaisingEvents = true };
            var errors = new StringBuilder();
            p.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) {
                if (e.Data == "PILAB_DESKTOP_READY") ready.TrySetResult(true);
            };
            p.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) {
                if (e.Data != null) lock(errors) if (errors.Length < 3000) errors.AppendLine(Config.SafeLog(e.Data));
            };
            p.Exited += delegate {
                ready.TrySetResult(false);
                if (IsDisposed || quitting || p != host) return;
                try { BeginInvoke(new Action(delegate {
                    if (p != host || switching || quitting) return;
                    mode = ""; RefreshState();
                    if (web != null) { web.Dispose(); web = null; }
                    browserLink.Visible = false;
                    message.Text = T("服务已停止。在下方选择「切换模式」重新打开。","Service stopped. Choose Mode to restart.");
                })); } catch (InvalidOperationException) { }
            };
            p.Start(); host = p;
            p.BeginOutputReadLine(); p.BeginErrorReadLine();
            if (await Task.WhenAny(ready.Task,Task.Delay(60000)) != ready.Task || !await ready.Task) {
                if (p.HasExited) p.WaitForExit();
                StopHost();
                string details;
                lock(errors) details = errors.ToString();
                throw new IOException(T("无法启动本地服务。检查端口 ","Cannot start the local service. Check port ") +
                    Config.Port + "  (PILAB_DESKTOP_PORT)\n" + details);
            }
            url = Config.Origin + "/";
            if (next != "preview") {
                string path = Config.Port == 8765 ? ".state/web.token" : ".state/web-"+Config.Port+".token";
                string token = File.ReadAllText(path).Trim();
                if (!Regex.IsMatch(token,"^[a-f0-9]{48}$")) throw new IOException("Invalid local session.");
                url += "#" + token + (next == "mcu" ? "~mcu" : "");
            }
            mode = next;
            if (!external) {
                try { await ShowWeb(); }
                catch (Exception ex) {
                    if (testing) throw;
                    if (web != null) { web.Dispose(); web = null; }
                    external = true;
                    message.Text = "WebView2   ·   " + ex.Message;
                }
            }
            if (external) {
                browserLink.Visible = true;
                message.Text = T("工作台已在浏览器打开。请保持此窗口运行。","PiLab is running in your browser. Keep this window open.") +
                    "\n\n" + Config.Origin;
                OpenBrowser();
            }
        } finally {
            switching = false; strip.Enabled = true; RefreshState();
        }
    }
    void OpenBrowser()
    {
        if (host == null || host.HasExited || url == null) return;
        try { Config.Open(url); } catch (Exception ex) { Error(ex.Message); }
    }

    async Task ShowWeb()
    {
        web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(243,247,252) };
        Controls.Add(web); web.BringToFront();
        var env = await CoreWebView2Environment.CreateAsync(null,Path.Combine(Config.Root,".state",testing ? "desktop-test-profile" : "desktop-profile"));
        await web.EnsureCoreWebView2Async(env);
        var core = web.CoreWebView2;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.IsStatusBarEnabled = false;
        // The only page-to-desktop messages are the two UI language choices.
        core.Settings.IsWebMessageEnabled = true;
        core.WebMessageReceived += delegate(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
            if (!e.Source.StartsWith(Config.Origin + "/",StringComparison.Ordinal)) return;
            try {
                if (e.WebMessageAsJson == "\"en\"") SetLanguage(true);
                if (e.WebMessageAsJson == "\"zh-CN\"") SetLanguage(false);
            } catch(Exception ex) { Error(ex.Message); }
        };
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
            if (e.Uri.StartsWith(Config.Origin + "/",StringComparison.Ordinal) ||
                e.Uri.StartsWith("blob:" + Config.Origin + "/",StringComparison.Ordinal)) return;
            e.Cancel = true;
            if (e.IsUserInitiated && e.Uri.StartsWith("https://",StringComparison.Ordinal)) Config.Open(e.Uri);
        };
        core.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) {
            e.Handled = true;
            if (e.IsUserInitiated && e.Uri.StartsWith("https://",StringComparison.Ordinal)) Config.Open(e.Uri);
        };
        core.PermissionRequested += delegate(object sender, CoreWebView2PermissionRequestedEventArgs e) {
            e.State = CoreWebView2PermissionState.Deny;
        };
        await core.AddScriptToExecuteOnDocumentCreatedAsync(
            "if(window===window.top && location.origin==='" + Config.Origin + "'){" +
            "window.addEventListener('pilab-language',e=>window.chrome.webview.postMessage(e.detail));" +
            (mode == "preview" ? "sessionStorage.removeItem('pilab');" : "") +
            "localStorage.setItem('pilab.locale','" + (english ? "en" : "zh-CN") + "');}");
        core.Navigate(url);
    }

    async Task Smoke()
    {
        // Test only a new, isolated profile. Do not send input to user projects.
        string snapshot = "";
        for (int i = 0; i < 150; i++) {
            await Task.Delay(400);
            snapshot = await web.ExecuteScriptAsync(
                "({ready:document.readyState,rows:document.querySelectorAll('[data-row]').length," +
                "webgl:!!document.createElement('canvas').getContext('webgl2')," +
                "canvas:!!document.querySelector('canvas.ws-canvas')," +
                "body:document.body?.innerText.slice(0,160)})");
            if (snapshot.Contains("\"rows\":13") && snapshot.Contains("\"canvas\":true")) break;
        }
        if (!snapshot.Contains("\"rows\":13") || !snapshot.Contains("\"webgl\":true") || !snapshot.Contains("\"canvas\":true"))
            throw new Exception("WebView2 preview did not finish loading. " + snapshot);
        bool old = english;
        await web.ExecuteScriptAsync("document.querySelector('[data-lang=" + (old ? "zh-CN" : "en") + "]').click()");
        for (int i=0; i<60 && english == old; i++) await Task.Delay(50);
        if (english == old) throw new Exception("Desktop language sync failed.");
        await web.ExecuteScriptAsync("document.querySelector('[data-lang=" + (old ? "en" : "zh-CN") + "]').click()");
        for (int i=0; i<60 && english != old; i++) await Task.Delay(50);
        if (english != old) throw new Exception("Desktop language restore failed.");
        string loaded = await web.ExecuteScriptAsync(
            "(()=>{const b=document.querySelector('.ws-edit [data-cmd=run]'); if(!b)return false;b.click();return true;})()");
        if (loaded != "true") throw new Exception("Simulation command missing.");
        for (int n=0;n<45;n++) {
            await Task.Delay(400);
            if (await web.ExecuteScriptAsync("!!document.querySelector('[data-el=return]')") == "true") {
                await web.ExecuteScriptAsync("document.querySelector('[data-el=return]').click()");
                string info = "PASS WebView2 " + web.CoreWebView2.Environment.BrowserVersionString +
                    ", 13-part rover, WebGL 2, language sync, simulation, return\n" + snapshot;
                File.WriteAllText(".state/desktop-test.log",info);
                Result = 0; Close(); return;
            }
        }
        throw new Exception("Simulation did not start.");
    }

    static Task Run(string file,string args,Action<string> progress)
    {
        return Task.Run(delegate {
            var tail = new StringBuilder();
            using (var p = new Process { StartInfo = Config.StartInfo(file,args) }) {
                DataReceivedEventHandler output = delegate(object sender, DataReceivedEventArgs e) {
                    if (String.IsNullOrWhiteSpace(e.Data)) return;
                    var text = Config.SafeLog(e.Data);
                    lock(tail) {
                        tail.AppendLine(text);
                        if (tail.Length > 2500) tail.Remove(0,tail.Length-2000);
                    }
                    if (progress != null) progress(text);
                };
                p.OutputDataReceived += output; p.ErrorDataReceived += output;
                p.Start(); p.StandardInput.Close();
                p.BeginOutputReadLine(); p.BeginErrorReadLine();
                p.WaitForExit();
                if (p.ExitCode != 0) throw new IOException("PiLab ("+p.ExitCode+")\n"+tail);
            }
        });
    }
    async Task<bool> Command(string title, string file, string args)
    {
        if (busy || switching) return false;
        busy = true; strip.Enabled = false;
        var dialog = new Form { Text = title, Icon = Icon, Font = Font, Size = new Size(780,510),
            MinimumSize = new Size(530,350), StartPosition = FormStartPosition.CenterParent, BackColor = Color.White };
        var caption = new Label { AutoSize=false, Height=57, Dock=DockStyle.Top, TextAlign=ContentAlignment.MiddleLeft,
            Padding=new Padding(16,0,2,0), ForeColor=Color.FromArgb(24,52,96), Text=title+T("  ·  运行中","  ·  Running") };
        var log = new RichTextBox { Dock=DockStyle.Fill, ReadOnly=true, BorderStyle=BorderStyle.None, DetectUrls=false,
            Font=new Font("Consolas",10), BackColor=Color.FromArgb(21,33,55), ForeColor=Color.FromArgb(221,234,255) };
        var bar = new ProgressBar { Height=5, Dock=DockStyle.Top, Style=ProgressBarStyle.Marquee };
        var finish = new Button { Height=42, Dock=DockStyle.Bottom, Enabled=false, Text=T("正在运行，请保持窗口打开","Keep this window open while the task runs") };
        dialog.Controls.AddRange(new Control[]{log,bar,caption,finish});
        bool success = false, done = false;
        finish.Click += delegate { dialog.Close(); };
        dialog.FormClosing += delegate(object s, FormClosingEventArgs e) { e.Cancel = !done; };
        dialog.Shown += async delegate {
            try {
                await Run(file,args,delegate(string line){
                    if (dialog.IsDisposed) return;
                    dialog.BeginInvoke(new Action(delegate {
                        if (log.IsDisposed) return;
                        if (log.TextLength > 100000) { log.Select(0,30000); log.SelectedText = ""; }
                        log.AppendText(line + "\n"); log.Select(log.TextLength,0); log.ScrollToCaret();
                    }));
                });
                success = true;
            } catch (Exception ex) { log.AppendText("\n"+ex.Message+"\n"); }
            caption.Text = title + (success ? T("  ·  已完成","  ·  Completed") : T("  ·  失败，请查看日志","  ·  Failed. Check the log."));
            caption.ForeColor = success ? Color.FromArgb(0,119,88) : Color.Firebrick;
            bar.Style = ProgressBarStyle.Continuous; bar.Value = 100;
            finish.Text = T("关闭","Close"); finish.Enabled = true; done = true;
        };
        try { dialog.ShowDialog(this); }
        finally { dialog.Dispose(); busy = false; strip.Enabled = true; RefreshState(); }
        await Task.Yield();
        return success;
    }
    async Task Diagnostics()
    {
        await Command(T("检查环境","Environment check"),Config.Node,"doctor.mjs" +
            (ExternalVm() ? " --guest" : "") + (english ? " --en" : ""));
    }

    async Task PowerOff()
    {
        if (busy || switching) return;
        if (MessageBox.Show(this,T("确认已保存文件并结束任务？将安全关闭本工作区的树莓派虚拟机。",
            "Save files and stop active jobs first. Shut down this workspace's Pi now?"),
            "PiLab",MessageBoxButtons.OKCancel,MessageBoxIcon.Information) != DialogResult.OK) return;
        bool changeBack = mode == "serve";
        if (await Command(T("关闭树莓派","Shut down Pi"),Config.Node,"lab.mjs stop") && changeBack) {
            try { await Switch("preview"); } catch (Exception ex) { Error(ex.Message); }
        }
    }

    async Task Setup(string profile)
    {
        if (busy || switching) return;
        try {
            string name = profile == "Full" ? T("完整环境","Full") : profile == "MCU" ? T("单片机","MCU") : T("树莓派与 ROS 2","Pi and ROS 2");
            string note = T("将联网下载并在当前工作区安装组件。可重新执行同一安装来恢复中断的下载。请先保存文件并结束正在运行的实验。",
                "Setup downloads components into this workspace. Re-run to resume a download. Save files and stop active experiments first.");
            if (profile != "MCU") note += T("\n\n需要 Windows OpenSSH 客户端和 NTFS 磁盘。完整环境建议预留 35 GiB。首次启动和编译需要一段时间。",
                "\n\nRequires Windows OpenSSH Client and NTFS. Allow 35 GiB free for Full. First boot and compilation take time.");
            if (MessageBox.Show(this,note+"\n\n"+Config.Root,name,MessageBoxButtons.OKCancel,MessageBoxIcon.Information) != DialogResult.OK) return;
            string ps = Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe");
            // Only one of three constant profile names reaches PowerShell. The
            // working directory is passed separately, including non-ASCII paths.
            string args = "-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -Command \"[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); " +
                "& .\\setup.ps1 -BundledRuntime -Profile " + profile + "\"";
            if (await Command(name,ps,args)) {
                string next = profile == "MCU" ? "mcu" : "serve";
                if (MessageBox.Show(this,T("安装完成。现在重新加载工作台并进入","Ready. Reload the workbench in ") +
                    ModeLabel(next) + "?",name,MessageBoxButtons.YesNo,MessageBoxIcon.Information) == DialogResult.Yes) await Switch(next);
            }
        } catch (Exception ex) { Error(ex.Message); }
    }
}

using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

// Keep the entry point independent of optional desktop libraries until the
// verified payload has been extracted. A new version never overwrites a workspace.
internal static class Bootstrap
{
    static bool Zh { get { return CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh"; } }
    static string Text(string zh, string en) { return Zh ? zh : en; }
    static bool quiet, extractOnly, test, browser;
    static string root;

    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        quiet = Array.IndexOf(args, "--self-test") >= 0 || Array.IndexOf(args, "--extract-only") >= 0;
        try {
            root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PiLab", Bundle.Version);
            for (int i = 0; i < args.Length; i++) {
                if (args[i] == "--home" && i+1 < args.Length) root = Path.GetFullPath(args[++i]);
                else if (args[i] == "--self-test") test = true;
                else if (args[i] == "--extract-only") extractOnly = true;
                else if (args[i] == "--browser") browser = true;
                else throw new ArgumentException("PiLab [--home folder] [--extract-only | --self-test | --browser]");
            }
            if (root.StartsWith(@"\\") || root == Path.GetPathRoot(root))
                throw new ArgumentException(Text("请选择本机上的新目录。","Use a new folder on a local drive."));
            using (var gate = new Mutex(false, @"Local\PiLab-unpack-" + Bundle.Version)) {
                try { if (!gate.WaitOne(TimeSpan.FromMinutes(4))) throw new IOException("Another PiLab setup is busy."); }
                catch (AbandonedMutexException) { }
                try {
                    if (!Directory.Exists(root)) {
                        if (quiet) Extract(null); else WithProgress();
                    }
                    string stamp = Path.Combine(root, ".pilab-version");
                    if ((File.GetAttributes(root) & FileAttributes.ReparsePoint) != 0 ||
                        !File.Exists(stamp) || File.ReadAllText(stamp) != Bundle.Digest ||
                        !File.Exists(Path.Combine(root, "PiLab.Desktop.exe")) || !File.Exists(Path.Combine(root,"runtime","node.exe")))
                        throw new IOException(Text("此目录不是当前版本的完整工作区。为保护已有工程，请用 --home 选择新目录。",
                            "This folder contains a different or incomplete installation. Choose a new folder with --home to preserve existing projects.") + "\n" + root);
                } finally { gate.ReleaseMutex(); }
            }
            if (extractOnly) return 0;
            var start = new ProcessStartInfo(Path.Combine(root, "PiLab.Desktop.exe"), test ? "--self-test" : browser ? "--browser" : "");
            start.UseShellExecute = false;
            start.WorkingDirectory = root;
            using (var app = Process.Start(start)) {
                if (test) { app.WaitForExit(); return app.ExitCode; }
            }
            return 0;
        } catch (Exception ex) {
            if (quiet) Console.Error.WriteLine(ex.ToString());
            else MessageBox.Show(ex.Message,"PiLab",MessageBoxButtons.OK,MessageBoxIcon.Error);
            return 1;
        }
    }

    static void WithProgress()
    {
        using (var window = new Form()) {
            window.Text = "PiLab";
            window.Font = new Font("Microsoft YaHei UI",10);
            window.BackColor = Color.FromArgb(20,31,52);
            window.ForeColor = Color.White;
            window.StartPosition = FormStartPosition.CenterScreen;
            window.FormBorderStyle = FormBorderStyle.FixedSingle;
            window.ControlBox = false;
            window.ClientSize = new Size(460,164);
            window.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            var brand = new Label { Text = "PiLab   " + Bundle.Version, Font = new Font("Segoe UI",21,FontStyle.Bold),
                AutoSize = true, Location = new Point(24,20) };
            var info = new Label { Text = Text("正在准备本地开发环境…","Preparing your local workspace…"), AutoSize = true, Location = new Point(28,83) };
            var bar = new ProgressBar { Left = 32, Top = 121, Width = 394, Height = 10 };
            window.Controls.AddRange(new Control[] {brand, info, bar});
            Exception failure = null;
            window.Shown += async delegate {
                try {
                    var progress = new Progress<int>(v => { if (!bar.IsDisposed) bar.Value = v; });
                    await Task.Run(() => Extract(progress));
                } catch (Exception ex) { failure = ex; }
                window.Close();
            };
            Application.Run(window);
            if (failure != null) throw failure;
        }
    }

    static void Extract(IProgress<int> progress)
    {
        var parent = Directory.GetParent(root);
        if (parent == null) throw new IOException("Invalid application directory.");
        Directory.CreateDirectory(parent.FullName);
        if ((parent.Attributes & FileAttributes.ReparsePoint) != 0) throw new IOException("Choose a normal local folder.");
        string staging = Path.Combine(parent.FullName, ".pilab-" + Guid.NewGuid().ToString("N").Substring(0,10));
        Directory.CreateDirectory(staging);
        try {
            using (Stream data = Assembly.GetExecutingAssembly().GetManifestResourceStream("PiLab.zip")) {
                using (var sha = SHA256.Create()) {
                    if (BitConverter.ToString(sha.ComputeHash(data)).Replace("-", "") != Bundle.Digest)
                        throw new InvalidDataException(Text("安装文件校验失败，请重新下载。","The package failed validation. Download it again."));
                }
                data.Position = 0;
                using (var archive = new ZipArchive(data,ZipArchiveMode.Read)) {
                    int k = 0, previous = -1;
                    foreach (var entry in archive.Entries) {
                        string path = Path.GetFullPath(Path.Combine(staging,entry.FullName));
                        if (!path.StartsWith(staging + Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase) || entry.FullName.IndexOf(':') >= 0)
                            throw new InvalidDataException("Invalid archive path.");
                        if (entry.Name.Length == 0) Directory.CreateDirectory(path);
                        else {
                            Directory.CreateDirectory(Path.GetDirectoryName(path));
                            entry.ExtractToFile(path, false);
                        }
                        int value = ++k * 100 / archive.Entries.Count;
                        if (progress != null && value != previous) progress.Report(value);
                        previous = value;
                    }
                }
            }
            File.WriteAllText(Path.Combine(staging,".pilab-version"),Bundle.Digest);
            Directory.Move(staging,root);
        } catch {
            // Only undo this process's fresh staging area. Never remove root.
            if (Directory.Exists(staging) && (File.GetAttributes(staging) & FileAttributes.ReparsePoint) == 0)
                Directory.Delete(staging,true);
            throw;
        }
    }
}

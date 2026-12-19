using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Threading;
using SolidWorks.Interop.sldworks;
using SolidWorks.Interop.swconst;

namespace PiLab
{
    public static class StepExport
    {
        [DllImport("ole32.dll")]
        static extern int CreateBindCtx(uint reserved, out IBindCtx context);

        // GetActiveObject and CreateInstance can attach to a user's existing session.
        // Ask the Running Object Table only for the process that we just started.
        static ISldWorks FindProcess(int pid)
        {
            IBindCtx context;
            Marshal.ThrowExceptionForHR(CreateBindCtx(0, out context));
            IRunningObjectTable table = null;
            IEnumMoniker entries = null;
            try
            {
                context.GetRunningObjectTable(out table);
                table.EnumRunning(out entries);
                var entry = new IMoniker[1];
                while (entries.Next(1, entry, IntPtr.Zero) == 0)
                {
                    try
                    {
                        string name;
                        entry[0].GetDisplayName(context, null, out name);
                        if (!String.Equals(name.TrimStart('!'), "SolidWorks_PID_" + pid,
                                           StringComparison.OrdinalIgnoreCase)) continue;
                        object obj;
                        table.GetObject(entry[0], out obj);
                        var app = obj as ISldWorks;
                        if (app != null && app.GetProcessID() == pid) return app;
                    }
                    catch (UnauthorizedAccessException) { }
                    catch (COMException) { } // An entry may disappear while enumerating.
                    finally { Marshal.ReleaseComObject(entry[0]); }
                }
                return null;
            }
            finally
            {
                if (entries != null) Marshal.ReleaseComObject(entries);
                if (table != null) Marshal.ReleaseComObject(table);
                Marshal.ReleaseComObject(context);
            }
        }

        static bool SameFile(IModelDoc2 model, string path)
        {
            return model != null && String.Equals(model.GetPathName(), path, StringComparison.OrdinalIgnoreCase);
        }

        public static void ConvertFile(string exe, string source, string dest)
        {
            ISldWorks app = null;
            using (var process = Process.Start(new ProcessStartInfo(exe) {
                UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(exe)
            }))
            {
                var timer = Stopwatch.StartNew();
                while (!process.HasExited && timer.Elapsed.TotalSeconds < 180)
                {
                    app = FindProcess(process.Id);
                    if (app != null) break;
                    Thread.Sleep(700);
                }
                if (app == null) throw new Exception("未能连接独立的 SOLIDWORKS 进程。请检查启动提示和许可。若无法启动，可在另一台有许可的电脑上另存为 STEP，再将 STEP 拖入 PiLab。");
                if (app.GetDocumentCount() != 0)
                    throw new Exception("新进程已有打开的文档，已停止导出并保留所有窗口。");
                try
                {
                    Export(app, source, dest);
                }
                finally
                {
                    // Never close a pre-existing session, a different document or a writable file.
                    try
                    {
                        var active = app.IActiveDoc2;
                        if (SameFile(active, source) && active.IsOpenedReadOnly() &&
                            !String.IsNullOrEmpty(active.GetTitle()))
                            app.CloseDoc(active.GetTitle());
                        if (app.GetDocumentCount() == 0) app.ExitApp();
                    }
                    catch (COMException) { } // The user may already have closed the exporter.
                }
            }
        }

        static void Export(ISldWorks app, string source, string dest)
        {
            bool assembly = String.Equals(Path.GetExtension(source), ".sldasm", StringComparison.OrdinalIgnoreCase);
            var spec = (IDocumentSpecification)app.GetOpenDocSpec(source);
            spec.DocumentType = (int)(assembly ? swDocumentTypes_e.swDocASSEMBLY : swDocumentTypes_e.swDocPART);
            spec.Silent = true;
            spec.ReadOnly = true;
            spec.AutoRepair = false;
            spec.AddToRecentDocumentList = (int)swAddToRecentDocumentList_e.swAddToRecentDocumentList_DontAdd;
            if (assembly)
            {
                spec.UseLightWeightDefault = false;
                spec.LightWeight = false;
                spec.IgnoreHiddenComponents = false;
                spec.UseSpeedPak = false;
            }
            var model = app.OpenDoc7(spec);
            if (!SameFile(model, source) || !model.IsOpenedReadOnly() ||
                (spec.Error & ~(int)swFileLoadError_e.swReadOnlyWarn) != 0)
                throw new Exception("未能只读打开目标文件，请检查版本和装配引用。错误码 " + spec.Error);
            int warnings = spec.Warning & ~(int)swFileLoadWarning_e.swFileLoadWarning_ReadOnly;
            int missing = (int)(swFileLoadWarning_e.swFileLoadWarning_MissingExternalReferences |
                                swFileLoadWarning_e.swFileLoadWarning_ComponentMissingReferencedConfig |
                                swFileLoadWarning_e.swFileLoadWarning_BasePartNotLoaded);
            if ((warnings & missing) != 0)
                throw new Exception("缺少引用文件或配置，请将装配体与引用件一起打包后重试。");
            if (warnings != 0) Console.WriteLine("SOLIDWORKS 打开警告码 " + warnings);

            int error = 0;
            app.ActivateDoc3(model.GetTitle(), false, (int)swRebuildOnActivation_e.swDontRebuildActiveDoc, ref error);
            var active = app.IActiveDoc2;
            if (!SameFile(active, source) || !active.IsOpenedReadOnly() ||
                (error != 0 && error != (int)swActivateDocError_e.swDocNeedsRebuildWarning))
                throw new Exception("没有激活指定的只读文档，已取消导出。");
            if (error != 0) Console.WriteLine("模型提示需要重建，请核实导出结果。");
            if (assembly && ((IAssemblyDoc)active).GetLightWeightComponentCount() != 0)
                throw new Exception("仍有轻化零件，请在 SOLIDWORKS 中完整解析装配体后导出。");

            active.ClearSelection2(true);
            string dir = Path.GetDirectoryName(dest);
            if (Directory.Exists(dir)) throw new IOException("导出目录已存在，请重试。");
            Directory.CreateDirectory(dir);
            error = warnings = 0;
            int flags = (int)(swSaveAsOptions_e.swSaveAsOptions_Silent | swSaveAsOptions_e.swSaveAsOptions_Copy);
            bool ok = active.Extension.SaveAs3(dest, (int)swSaveAsVersion_e.swSaveAsCurrentVersion,
                                                flags, null, null, ref error, ref warnings);
            if (!ok || error != 0 || !File.Exists(dest) || new FileInfo(dest).Length == 0)
                throw new Exception("STEP 导出失败，错误码 " + error + "，警告码 " + warnings);
            if (warnings != 0) Console.WriteLine("SOLIDWORKS 导出警告码 " + warnings);
        }
    }
}

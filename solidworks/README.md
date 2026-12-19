# 将 SOLIDWORKS 模型导入 PiLab

工作台直接读取 STEP、STL、OBJ 和单文件 GLB。原生文件的助手需要可以正常启动的 SOLIDWORKS 2026 和有效许可。若要从空白开始，可直接使用[底板设计器](../机器人工作台.md#设计安装底板)，在本地生成有圆角、通孔和中空支柱的 STEP。

1. 在这台 Windows 电脑上双击 `convert.cmd` 选择一个本地模型，或将一个 `.SLDPRT` 零件、顶层 `.SLDASM` 装配体拖到该脚本上。
2. 等待独立的 SOLIDWORKS 2026 窗口完成转换。首次运行可能需要完成许可验证。导出期间请勿操作这个新窗口。
3. 打开 `exports` 下新建的带时间戳目录，将其中的 `.step` 文件拖入 PiLab 的模型导入区。

工具在本机以只读方式打开已保存的模型，不调用原件保存或系统选项修改接口。每次导出使用新目录。脚本按进程号连接新窗口，不会关闭原有文档。

装配体需要完整的引用件和配置。若引用丢失，可以先用 SOLIDWORKS 的“打包”功能整理顶层装配体及其零部件。若导出生成多个 STEP 文件，请在 SOLIDWORKS 中手动导出单文件 STEP。预览使用几何数据，特征树、配合关系和运动控制程序需要单独处理。

在本目录运行下面的命令可检查 COM 注册和导出接口编译，全程无需启动 SOLIDWORKS。

```powershell
powershell.exe -NoProfile -STA -ExecutionPolicy RemoteSigned -File .\convert.ps1 -Check
```

`-Check` 只检查 COM 注册和转换接口，无法确认产品许可。若看到「无法获得许可」或「无效的使用许可号码」，应由许可管理员核实授权、版本和服务状态。在可正常使用 SOLIDWORKS 的电脑上另存为 STEP，再把 STEP 文件带回工作台也可以。

// Historical portable launcher only. The current build-launcher.cmd uses 中枢/Core/cmd/aieyra-link.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class Launcher
{
    [STAThread]
    private static int Main()
    {
        string root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
        try
        {
            var start = new ProcessStartInfo(Path.Combine(root, @"node_modules\electron\dist\electron.exe"));
            start.UseShellExecute = false;
            start.WorkingDirectory = root;
            start.Arguments = "\"" + root + "\"";
            start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            start.EnvironmentVariables.Remove("NODE_OPTIONS");
            start.EnvironmentVariables.Remove("AIEYRA_LINK_TEST_ROOT");
            using (Process process = Process.Start(start)) { }
            return 0;
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "Aieyra Link", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}

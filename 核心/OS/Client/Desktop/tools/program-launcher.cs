using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Windows.Forms;

internal static class ProgramLauncher
{
    // Windows splits backslashes before quotes differently from ordinary slashes.
    private static string Quote(string value)
    {
        var result = new StringBuilder().Append('"');
        int slashes = 0;
        foreach (char ch in value)
        {
            if (ch == '\\') { slashes++; continue; }
            if (ch == '"') result.Append('\\', slashes * 2 + 1);
            else result.Append('\\', slashes);
            result.Append(ch);
            slashes = 0;
        }
        return result.Append('\\', slashes * 2).Append('"').ToString();
    }

    [STAThread]
    private static int Main(string[] args)
    {
        bool home = ProgramIdentity.Module == "home";
        string folder = AppDomain.CurrentDomain.BaseDirectory;
        string install = home ? folder : Path.GetFullPath(Path.Combine(folder, ".."));
        string host = Path.Combine(install, "Aieyra OS", "Aieyra OS.exe");
        try
        {
            if (!home && !File.Exists(host)) host = Path.Combine(folder, "Aieyra OS.exe");
            var arguments = new StringBuilder();
            if (!home) arguments.Append("-module ").Append(ProgramIdentity.Module);
            foreach (string arg in args)
            {
                if (!home && (arg == "-module" || arg == "--module" ||
                    arg.StartsWith("-module=", StringComparison.Ordinal) || arg.StartsWith("--module=", StringComparison.Ordinal)))
                    throw new ArgumentException("这个入口已绑定 " + ProgramIdentity.Title + "。");
                arguments.Append(' ').Append(Quote(arg));
            }
            var start = new ProcessStartInfo(host, arguments.ToString());
            start.UseShellExecute = false;
            bool readout = Array.Exists(args, a => a == "-version" || a == "--version" || a == "-build-info" || a == "--build-info");
            start.RedirectStandardOutput = readout;
            using (Process child = Process.Start(start))
            {
                if (readout) Console.Write(child.StandardOutput.ReadToEnd());
                if (home || readout) { child.WaitForExit(); return child.ExitCode; }
            }
            return 0;
        }
        catch (Exception ex) when (ex is Win32Exception || ex is IOException || ex is ArgumentException || ex is UnauthorizedAccessException)
        {
            MessageBox.Show(ex.Message + Environment.NewLine + host, ProgramIdentity.Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}

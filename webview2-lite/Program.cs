// Photo 4x6 Print - Original WinForms UI + Lightweight WebView2 Ads Section
// Created by @unfiltered.vijudo
using System;
using System.Windows.Forms;

namespace Photo4x6
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            try
            {
#if NET6_0_OR_GREATER
                Application.SetHighDpiMode(HighDpiMode.SystemAware);
#endif
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Form1());
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Error starting Photo 4x6 Print:\n\n" + ex.Message + "\n\n" + ex.StackTrace,
                    "Launch Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }
    }
}

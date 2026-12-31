using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;

namespace Photo4x6
{
    /// <summary>
    /// Runtime anti-tamper & integrity protection for Photo 4x6 Print.
    /// Automatically closes the software if unauthorized changes are detected:
    ///   - Debugger / reverse-engineering tool attached
    ///   - Executable modified/replaced on disk (or mismatches optional .sha256 manifest)
    ///   - Free-mode ad panels removed, hidden, resized too small, or URL altered
    ///   - Original author credit (@unfiltered.vijudo) modified or hidden
    ///   - offline-pass.json manually forged or tampered with
    /// </summary>
    public static class IntegrityGuard
    {
        public const string ExpectedAuthor = "@unfiltered.vijudo";
        public const string ExpectedAdOrigin = "https://heroic-meringue-5c8f93.netlify.app/ads/";

        private static readonly byte[] PassSalt = Encoding.UTF8.GetBytes("P4X6_WINFORMS_INTEGRITY_2026_VIJUDO");

        private static string _startupExePath;
        private static string _startupExeHash;
        private static Timer _guardTimer;
        private static Form _hostForm;
        private static Func<bool> _runtimeCheck;
        private static bool _shuttingDown;

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool IsDebuggerPresent();

        public static void Initialize(Form form, Func<bool> runtimeCheck)
        {
            if (form == null) return;
            _hostForm = form;
            _runtimeCheck = runtimeCheck;

            try
            {
                _startupExePath = Environment.ProcessPath;
                if (!string.IsNullOrEmpty(_startupExePath) && File.Exists(_startupExePath))
                {
                    _startupExeHash = ComputeFileSha256(_startupExePath);
                    VerifyExternalSha256IfPresent(_startupExePath, _startupExeHash);
                }
            }
            catch
            {
                // Ignore read-lock errors on restricted folders at startup
            }

            if (IsDebuggerDetected())
            {
                TriggerAutoClose("Unauthorized debugger detected.");
                return;
            }

            if (_guardTimer == null)
            {
                _guardTimer = new Timer { Interval = 2000 };
                _guardTimer.Tick += (s, e) => RunPeriodicCheck();
            }
            if (!_guardTimer.Enabled)
            {
                _guardTimer.Start();
            }
        }

        public static void Stop()
        {
            try
            {
                if (_guardTimer != null)
                {
                    _guardTimer.Stop();
                    _guardTimer.Dispose();
                    _guardTimer = null;
                }
            }
            catch { }
        }

        private static int _diskCheckCounter = 0;

        private static void RunPeriodicCheck()
        {
            if (_shuttingDown || _hostForm == null || _hostForm.IsDisposed) return;

            if (IsDebuggerDetected())
            {
                TriggerAutoClose("Unauthorized debugger detected.");
                return;
            }

            if (_runtimeCheck != null)
            {
                try
                {
                    if (!_runtimeCheck())
                    {
                        TriggerAutoClose("Software layout or ad integrity check failed.");
                        return;
                    }
                }
                catch
                {
                    TriggerAutoClose("Software integrity verification failed.");
                    return;
                }
            }

            // Re-check EXE file hash on disk every ~10 seconds (5 ticks)
            _diskCheckCounter++;
            if (_diskCheckCounter >= 5)
            {
                _diskCheckCounter = 0;
                try
                {
                    if (!string.IsNullOrEmpty(_startupExeHash) &&
                        !string.IsNullOrEmpty(_startupExePath) &&
                        File.Exists(_startupExePath))
                    {
                        string currentHash = ComputeFileSha256(_startupExePath);
                        if (!string.Equals(_startupExeHash, currentHash, StringComparison.OrdinalIgnoreCase))
                        {
                            TriggerAutoClose("Executable file was modified while running.");
                        }
                    }
                }
                catch { }
            }
        }

        private static bool IsDebuggerDetected()
        {
            try
            {
                if (Debugger.IsAttached) return true;
                if (IsDebuggerPresent()) return true;
            }
            catch { }
            return false;
        }

        private static void VerifyExternalSha256IfPresent(string exePath, string actualHash)
        {
            string shaFile = exePath + ".sha256";
            if (!File.Exists(shaFile)) return;

            string raw = File.ReadAllText(shaFile).Trim();
            if (string.IsNullOrEmpty(raw)) return;
            string expectedHash = raw.Split(new[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)[0];

            if (expectedHash.Length == 64 &&
                !string.Equals(expectedHash, actualHash, StringComparison.OrdinalIgnoreCase))
            {
                TriggerAutoClose("Executable checksum mismatch.");
            }
        }

        public static string ComputeFileSha256(string filePath)
        {
            using (FileStream fs = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
            using (SHA256 sha = SHA256.Create())
            {
                byte[] hash = sha.ComputeHash(fs);
                return BitConverter.ToString(hash).Replace("-", "").ToLowerInvariant();
            }
        }

        public static string ComputePassSignature(bool active, string uid, string email, string planName, double expiresAtMs, double verifiedAtMs)
        {
            string machine = Environment.MachineName + "|" + Environment.UserName;
            string payload = string.Format(
                System.Globalization.CultureInfo.InvariantCulture,
                "{0}|{1}|{2}|{3}|{4:R}|{5:R}|{6}",
                active ? "1" : "0",
                uid ?? "",
                email ?? "",
                planName ?? "",
                expiresAtMs,
                verifiedAtMs,
                machine
            );

            using (HMACSHA256 hmac = new HMACSHA256(PassSalt))
            {
                byte[] sigBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(payload));
                return Convert.ToBase64String(sigBytes);
            }
        }

        public static void TriggerAutoClose(string reason)
        {
            if (_shuttingDown) return;
            _shuttingDown = true;

            try { Stop(); } catch { }

            try
            {
                MessageBox.Show(
                    "Software integrity change detected.\nPhoto 4x6 Print will now close automatically.\n\n(" + reason + ")",
                    "Security Alert",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
            catch { }

            try
            {
                Application.Exit();
            }
            catch { }

            Environment.Exit(1);
        }
    }
}
